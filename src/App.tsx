import { Component, useCallback, useMemo, useState } from 'react';
import { buildItemCatalog } from './core/calculations';
import { formatDisplayDate } from './core/dates';
import { formatCurrency } from './core/money';
import { applyThemeToDocument, getNextTheme } from './core/themes';
import type {
  BackupPayload,
  BusinessNote,
  ISODateString,
  NavSection,
  NoteFormInput,
  RestoreMode,
  RestoreResult,
  SaleRecord,
  ShopSettingsInput,
  ThemeOption,
  ToastMessage,
} from './core/types';
import {
  createNote,
  createSale,
  deleteNote,
  deleteSale,
  restoreBackup,
  saveSettings,
  updateNote,
  updateSale,
} from './db/repository';
import { useShopData } from './hooks/useShopData';
import { useTodayDate } from './hooks/useTodayDate';
import { Layout } from './components/Layout';
import { ConfirmDialog } from './components/ui/ConfirmDialog';
import { SaleDetailModal } from './components/ui/SaleDetailModal';
import { SaleEditModal } from './components/ui/SaleEditModal';
import { ToastContainer } from './components/ui/ToastContainer';
import { AddSaleView } from './views/AddSaleView';
import { AnalyticsView } from './views/AnalyticsView';
import { DashboardView } from './views/DashboardView';
import { NotesView } from './views/NotesView';
import { ReportsView } from './views/ReportsView';
import { SalesHistoryView } from './views/SalesHistoryView';
import { SettingsView } from './views/SettingsView';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class AppErrorBoundary extends Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error.message || 'An unexpected interface error occurred.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="app-shell flex min-h-screen items-center justify-center bg-canvas p-6 text-ink">
          <div className="ui-card w-full max-w-md p-6">
            <h1 className="text-lg font-semibold">Something went wrong</h1>
            <p className="mt-2 text-sm text-ink-secondary">
              Your saved sales and notes remain safely in your browser&apos;s local database. Reload the application to continue.
            </p>
            {this.state.message && (
              <p className="ui-code-box mt-3 p-2.5 font-mono text-xs">{this.state.message}</p>
            )}
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="ui-btn-primary mt-5 min-h-[40px] px-4 py-2 text-sm"
            >
              Reload application
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function ShopManagerApp() {
  const { sales, notes, settings, isLoading, error } = useShopData();
  const todayIso = useTodayDate(settings.timezone);

  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [reportTargetDate, setReportTargetDate] = useState<ISODateString | null>(null);

  const [inspectedSale, setInspectedSale] = useState<SaleRecord | null>(null);
  const [editingSale, setEditingSale] = useState<SaleRecord | null>(null);
  const [deletingSale, setDeletingSale] = useState<SaleRecord | null>(null);
  const [deletingNote, setDeletingNote] = useState<BusinessNote | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (type: ToastMessage['type'], title: string, detail?: string) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, type, title, detail }]);
      window.setTimeout(
        () => {
          setToasts((prev) => prev.filter((t) => t.id !== id));
        },
        type === 'error' ? 6000 : 4000,
      );
    },
    [],
  );

  const itemCatalog = useMemo(() => buildItemCatalog(sales), [sales]);

  const activeInspectedSale = useMemo(() => {
    if (!inspectedSale) return null;
    return sales.find((s) => s.id === inspectedSale.id) ?? null;
  }, [inspectedSale, sales]);

  const handleCreateSale = useCallback(
    async (values: { itemName: string; quantity: string; price: string; date: string }) => {
      try {
        const saved = await createSale(values);
        notify(
          'success',
          'Sale saved',
          `${saved.itemName} · ${formatCurrency(saved.totalPaisa, settings.currencyDisplay)} (${saved.id})`,
        );
        return saved;
      } catch (err) {
        notify(
          'error',
          'Could not save sale',
          err instanceof Error ? err.message : 'Database write failed.',
        );
        throw err;
      }
    },
    [notify, settings.currencyDisplay],
  );

  const handleUpdateSale = useCallback(
    async (
      id: string,
      values: { itemName: string; quantity: string; price: string; date: string },
    ) => {
      try {
        const updated = await updateSale(id, values);
        notify(
          'success',
          'Transaction updated',
          `${updated.itemName} · ${formatCurrency(updated.totalPaisa, settings.currencyDisplay)}`,
        );
      } catch (err) {
        notify(
          'error',
          'Could not update transaction',
          err instanceof Error ? err.message : 'Database update failed.',
        );
        throw err;
      }
    },
    [notify, settings.currencyDisplay],
  );

  const confirmDeleteSale = useCallback(async () => {
    if (!deletingSale || isDeleting) return;
    setIsDeleting(true);
    try {
      await deleteSale(deletingSale.id);
      if (inspectedSale?.id === deletingSale.id) setInspectedSale(null);
      notify('success', 'Transaction deleted', `${deletingSale.itemName} (${deletingSale.id})`);
      setDeletingSale(null);
    } catch (err) {
      notify(
        'error',
        'Could not delete transaction',
        err instanceof Error ? err.message : 'Database delete failed.',
      );
    } finally {
      setIsDeleting(false);
    }
  }, [deletingSale, inspectedSale, isDeleting, notify]);

  const handleCreateNote = useCallback(
    async (input: NoteFormInput) => {
      try {
        const created = await createNote(input);
        notify('success', 'Note saved', created.title);
      } catch (err) {
        notify('error', 'Could not save note', err instanceof Error ? err.message : 'Save failed.');
        throw err;
      }
    },
    [notify],
  );

  const handleUpdateNote = useCallback(
    async (id: string, input: NoteFormInput) => {
      try {
        const updated = await updateNote(id, input);
        notify('success', 'Note updated', updated.title);
      } catch (err) {
        notify(
          'error',
          'Could not update note',
          err instanceof Error ? err.message : 'Update failed.',
        );
        throw err;
      }
    },
    [notify],
  );

  const confirmDeleteNote = useCallback(async () => {
    if (!deletingNote || isDeleting) return;
    setIsDeleting(true);
    try {
      await deleteNote(deletingNote.id);
      notify('success', 'Note deleted', deletingNote.title);
      setDeletingNote(null);
    } catch (err) {
      notify(
        'error',
        'Could not delete note',
        err instanceof Error ? err.message : 'Delete failed.',
      );
    } finally {
      setIsDeleting(false);
    }
  }, [deletingNote, isDeleting, notify]);

  const handleSaveSettings = useCallback(
    async (partial: Partial<ShopSettingsInput>) => {
      try {
        await saveSettings(partial);
        notify('success', 'Settings saved');
      } catch (err) {
        notify(
          'error',
          'Could not save settings',
          err instanceof Error ? err.message : 'Save failed.',
        );
      }
    },
    [notify],
  );

  const handleSelectTheme = useCallback(
    async (nextTheme: ThemeOption) => {
      const previousTheme = settings.theme;
      if (nextTheme === previousTheme) return;
      applyThemeToDocument(nextTheme);
      try {
        await saveSettings({ theme: nextTheme });
      } catch (err) {
        applyThemeToDocument(previousTheme);
        notify(
          'error',
          'Could not update theme',
          err instanceof Error ? err.message : 'Save failed.',
        );
      }
    },
    [notify, settings.theme],
  );

  const handleCycleTheme = useCallback(() => {
    void handleSelectTheme(getNextTheme(settings.theme));
  }, [handleSelectTheme, settings.theme]);

  const handleRestoreBackup = useCallback(
    async (
      payload: BackupPayload,
      mode: RestoreMode,
      applySettingsOnMerge: boolean,
    ): Promise<RestoreResult> => {
      try {
        const result = await restoreBackup(payload, mode, undefined, { applySettingsOnMerge });
        const summary =
          mode === 'replace'
            ? `Restored ${result.salesAdded} sales and ${result.notesAdded} notes.`
            : `Added ${result.salesAdded} sales (${result.salesSkipped} already existed) and ${result.notesAdded} notes (${result.notesSkipped} already existed).`;
        notify('success', mode === 'replace' ? 'Backup restored' : 'Backup merged', summary);
        return result;
      } catch (err) {
        notify(
          'error',
          'Backup restore failed',
          err instanceof Error ? err.message : 'Existing data was not modified.',
        );
        throw err;
      }
    },
    [notify],
  );

  const handleOpenDailyReport = useCallback((dateIso: ISODateString) => {
    setReportTargetDate(dateIso);
    setActiveSection('reports');
  }, []);

  return (
    <Layout
      activeSection={activeSection}
      onNavigate={setActiveSection}
      settings={settings}
      todayIso={todayIso}
      onCycleTheme={handleCycleTheme}
      storageError={error}
    >
      {isLoading ? (
        <div className="space-y-6" aria-busy="true" aria-label="Loading shop records">
          <div className="ui-card grid grid-cols-1 divide-y divide-line overflow-hidden sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div key={idx} className="h-28 p-5">
                <div className="h-3 w-24 bg-subtle" />
                <div className="mt-4 h-7 w-36 bg-subtle" />
              </div>
            ))}
          </div>
          <div className="ui-card h-64" />
        </div>
      ) : (
        <>
          {activeSection === 'dashboard' && (
            <DashboardView
              sales={sales}
              notes={notes}
              settings={settings}
              todayIso={todayIso}
              onNavigate={setActiveSection}
              onInspectSale={setInspectedSale}
              onOpenDailyReport={handleOpenDailyReport}
            />
          )}

          {activeSection === 'add-sale' && (
            <AddSaleView
              sales={sales}
              catalog={itemCatalog}
              settings={settings}
              todayIso={todayIso}
              onCreateSale={handleCreateSale}
              onInspectSale={setInspectedSale}
              onOpenHistory={() => setActiveSection('history')}
            />
          )}

          {activeSection === 'history' && (
            <SalesHistoryView
              sales={sales}
              settings={settings}
              todayIso={todayIso}
              onInspectSale={setInspectedSale}
              onEditSale={setEditingSale}
              onDeleteSale={setDeletingSale}
              onNavigateAddSale={() => setActiveSection('add-sale')}
              onOpenDailyReport={handleOpenDailyReport}
              onNotify={notify}
            />
          )}

          {activeSection === 'analytics' && (
            <AnalyticsView
              sales={sales}
              settings={settings}
              todayIso={todayIso}
              onNavigateAddSale={() => setActiveSection('add-sale')}
            />
          )}

          {activeSection === 'reports' && (
            <ReportsView
              sales={sales}
              settings={settings}
              todayIso={todayIso}
              initialDate={reportTargetDate}
              onNavigateAddSale={() => setActiveSection('add-sale')}
              onNotify={notify}
            />
          )}

          {activeSection === 'notes' && (
            <NotesView
              notes={notes}
              settings={settings}
              todayIso={todayIso}
              onCreateNote={handleCreateNote}
              onUpdateNote={handleUpdateNote}
              onDeleteNote={setDeletingNote}
            />
          )}

          {activeSection === 'settings' && (
            <SettingsView
              sales={sales}
              notes={notes}
              settings={settings}
              todayIso={todayIso}
              onSaveSettings={handleSaveSettings}
              onSelectTheme={handleSelectTheme}
              onRestoreBackup={handleRestoreBackup}
              onNotify={notify}
            />
          )}
        </>
      )}

      <SaleDetailModal
        sale={activeInspectedSale}
        settings={settings}
        onClose={() => setInspectedSale(null)}
        onEdit={(sale) => {
          setInspectedSale(null);
          setEditingSale(sale);
        }}
        onDelete={(sale) => setDeletingSale(sale)}
      />

      <SaleEditModal
        sale={editingSale}
        catalog={itemCatalog}
        settings={settings}
        onClose={() => setEditingSale(null)}
        onSave={handleUpdateSale}
      />

      <ConfirmDialog
        open={Boolean(deletingSale)}
        tone="danger"
        title="Delete transaction?"
        description="This permanently deletes the transaction from your local database. Daily, weekly, monthly totals, charts, and reports will update automatically."
        details={
          deletingSale
            ? `${deletingSale.id} · ${deletingSale.itemName} · ${formatDisplayDate(
                deletingSale.date,
                settings.dateFormat,
              )} · ${formatCurrency(deletingSale.totalPaisa, settings.currencyDisplay)}`
            : undefined
        }
        confirmLabel="Delete transaction"
        isBusy={isDeleting}
        onConfirm={confirmDeleteSale}
        onCancel={() => setDeletingSale(null)}
      />

      <ConfirmDialog
        open={Boolean(deletingNote)}
        tone="danger"
        title="Delete business note?"
        description="This permanently removes the note from your business journal. Your sales records are not affected."
        details={deletingNote ? deletingNote.title : undefined}
        confirmLabel="Delete note"
        isBusy={isDeleting}
        onConfirm={confirmDeleteNote}
        onCancel={() => setDeletingNote(null)}
      />

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </Layout>
  );
}

export default function App() {
  return (
    <AppErrorBoundary>
      <ShopManagerApp />
    </AppErrorBoundary>
  );
}

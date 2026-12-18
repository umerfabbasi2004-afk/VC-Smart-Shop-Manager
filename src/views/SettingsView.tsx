import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Upload,
} from 'lucide-react';
import {
  COMMON_TIMEZONES,
  DEFAULT_TIMEZONE,
  formatDisplayDate,
  formatTimestamp,
} from '../core/dates';
import { buildBackupJson, buildSalesCsv, triggerFileDownload } from '../core/export';
import { formatCurrency } from '../core/money';
import { THEME_OPTIONS, THEMES, type ThemeMeta } from '../core/themes';
import type {
  BackupPayload,
  BusinessNote,
  CurrencyDisplayOption,
  DateFormatOption,
  ISODateString,
  RestoreMode,
  RestoreResult,
  SaleRecord,
  ShopSettings,
  ShopSettingsInput,
  ThemeOption,
} from '../core/types';
import { validateBackupPayload, type BackupSummary } from '../core/validation';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { PWAInstallButton } from '../components/ui/PWAInstallButton';

interface SettingsViewProps {
  sales: readonly SaleRecord[];
  notes: readonly BusinessNote[];
  settings: ShopSettings;
  todayIso: ISODateString;
  onSaveSettings: (partial: Partial<ShopSettingsInput>) => Promise<void>;
  onSelectTheme: (theme: ThemeOption) => Promise<void>;
  onRestoreBackup: (
    payload: BackupPayload,
    mode: RestoreMode,
    applySettingsOnMerge: boolean,
  ) => Promise<RestoreResult>;
  onNotify: (type: 'success' | 'error' | 'info', title: string, detail?: string) => void;
}

function ThemePreviewCard({
  meta,
  selected,
  onSelect,
}: {
  meta: ThemeMeta;
  selected: boolean;
  onSelect: () => void;
}) {
  const p = meta.preview;

  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={`group flex flex-col overflow-hidden text-left transition-colors ${
        selected
          ? 'border-2 border-accent-ink bg-subtle/60'
          : 'border border-line bg-surface hover:border-line-strong hover:bg-subtle/35'
      } rounded-[var(--t-radius-control)]`}
    >
      {/* Miniature authentic UI preview demonstrating canvas, fonts, cards, and button style */}
      <div
        aria-hidden="true"
        className="relative flex h-28 w-full overflow-hidden border-b border-line"
        style={{
          backgroundColor: p.canvas,
          backgroundImage: p.hasGrid
            ? 'linear-gradient(to right, rgba(147,197,253,0.12) 1px, transparent 1px), linear-gradient(to bottom, rgba(147,197,253,0.12) 1px, transparent 1px)'
            : meta.id === 'cafe'
              ? 'radial-gradient(rgba(122,59,30,0.12) 1px, transparent 1px)'
              : 'none',
          backgroundSize: p.hasGrid ? '12px 12px' : '10px 10px',
        }}
      >
        {/* Mini sidebar */}
        <div
          className="flex w-11 shrink-0 flex-col gap-1.5 p-2"
          style={{
            backgroundColor: p.sidebar,
            borderRight: `1px solid ${p.border}`,
          }}
        >
          <div
            className="h-2.5 w-2.5"
            style={{ backgroundColor: p.accent, borderRadius: p.btnRadius }}
          />
          <div
            className="mt-1 h-1.5 w-full"
            style={{ backgroundColor: p.accent, opacity: 0.75, borderRadius: p.btnRadius }}
          />
          <div
            className="h-1.5 w-4/5"
            style={{ backgroundColor: p.muted, opacity: 0.35, borderRadius: p.btnRadius }}
          />
          <div
            className="h-1.5 w-3/4"
            style={{ backgroundColor: p.muted, opacity: 0.35, borderRadius: p.btnRadius }}
          />
        </div>

        {/* Mini workspace card */}
        <div className="flex flex-1 flex-col justify-between p-3">
          <div
            className="flex items-start justify-between gap-2 p-2.5"
            style={{
              backgroundColor: p.surface,
              border: `${p.cardBorderWidth} solid ${p.border}`,
              borderRadius: p.cardRadius,
              boxShadow: p.cardShadow,
            }}
          >
            <div>
              <div
                className="text-[11px] font-semibold leading-none"
                style={{ color: p.ink, fontFamily: p.displayFont }}
              >
                Today&apos;s Sales
              </div>
              <div
                className="mt-1.5 font-mono text-xs font-semibold tabular-nums leading-none"
                style={{ color: p.accent }}
              >
                Rs. 12,450
              </div>
            </div>
            <div className="flex items-end gap-0.5 pt-1">
              {[8, 13, 10, 16].map((h, i) => (
                <span
                  key={i}
                  className="w-1.5"
                  style={{
                    height: `${h}px`,
                    backgroundColor: i === 3 ? p.accent : p.muted,
                    opacity: i === 3 ? 1 : 0.45,
                    borderRadius: meta.id === 'cafe' ? '4px 4px 1px 1px' : '0px',
                  }}
                />
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span
              className="font-mono text-[10px] leading-none"
              style={{ color: p.muted }}
            >
              18-12-2026
            </span>
            <span
              className="px-2.5 py-1 text-[10px] font-semibold leading-none"
              style={{
                backgroundColor: p.accent,
                color: p.accentFg,
                borderRadius: p.btnRadius,
                boxShadow: p.btnShadow,
              }}
            >
              Save
            </span>
          </div>
        </div>
      </div>

      {/* Theme description */}
      <div className="flex flex-1 flex-col p-3.5">
        <div className="flex items-center justify-between gap-2">
          <span className="font-display text-sm font-semibold text-ink">{meta.label}</span>
          {selected && (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-accent-ink">
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Active</span>
            </span>
          )}
        </div>
        <p className="mt-1 text-xs leading-relaxed text-ink-secondary">{meta.tagline}</p>
        <p className="mt-2.5 text-[11px] text-ink-muted">
          {meta.fontLabel} · {meta.styleLabel}
        </p>
      </div>
    </button>
  );
}

export function SettingsView({
  sales,
  notes,
  settings,
  todayIso,
  onSaveSettings,
  onSelectTheme,
  onRestoreBackup,
  onNotify,
}: SettingsViewProps) {
  const [shopName, setShopName] = useState(settings.shopName);
  const [currencyDisplay, setCurrencyDisplay] = useState<CurrencyDisplayOption>(
    settings.currencyDisplay,
  );
  const [dateFormat, setDateFormat] = useState<DateFormatOption>(settings.dateFormat);
  const [timezone, setTimezone] = useState(settings.timezone);
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [pendingBackup, setPendingBackup] = useState<{
    filename: string;
    payload: BackupPayload;
    summary: BackupSummary;
  } | null>(null);
  const [backupErrors, setBackupErrors] = useState<string[]>([]);
  const [applySettingsOnMerge, setApplySettingsOnMerge] = useState(false);
  const [confirmMode, setConfirmMode] = useState<RestoreMode | null>(null);
  const [isRestoring, setIsRestoring] = useState(false);

  const isOnline = useOnlineStatus();

  useEffect(() => {
    setShopName(settings.shopName);
    setCurrencyDisplay(settings.currencyDisplay);
    setDateFormat(settings.dateFormat);
    setTimezone(settings.timezone);
  }, [settings]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingProfile(true);
    try {
      await onSaveSettings({
        shopName,
        currencyDisplay,
        dateFormat,
        timezone,
      });
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleExportJson = () => {
    const json = buildBackupJson(sales, notes, settings);
    const filename = `karachi-shop-backup-${todayIso}.json`;
    triggerFileDownload(filename, json, 'application/json;charset=utf-8');
    onNotify(
      'success',
      'Backup downloaded',
      `${sales.length} sales and ${notes.length} notes saved to ${filename}.`,
    );
  };

  const handleExportCsv = () => {
    if (sales.length === 0) {
      onNotify('info', 'No sales to export', 'Record at least one sale before exporting CSV.');
      return;
    }
    const sorted = [...sales].sort((a, b) =>
      a.date !== b.date ? (a.date > b.date ? -1 : 1) : a.createdAt > b.createdAt ? -1 : 1,
    );
    const csv = buildSalesCsv(sorted, settings.dateFormat, settings.timezone);
    const filename = `karachi-shop-sales-${todayIso}.csv`;
    triggerFileDownload(filename, csv, 'text/csv;charset=utf-8');
    onNotify('success', 'CSV exported', `${sorted.length} sales saved to ${filename}.`);
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setPendingBackup(null);
    setBackupErrors([]);

    try {
      const text = await file.text();
      let parsed: unknown;
      try {
        parsed = JSON.parse(text);
      } catch {
        setBackupErrors(['The selected file is not valid JSON. Existing data was not changed.']);
        return;
      }

      const validation = validateBackupPayload(parsed);
      if (!validation.ok) {
        setBackupErrors(validation.errors);
        return;
      }

      setPendingBackup({
        filename: file.name,
        payload: validation.data,
        summary: validation.summary,
      });
    } catch {
      setBackupErrors(['Could not read the selected file. Existing data was not changed.']);
    }
  };

  const executeRestore = async () => {
    if (!pendingBackup || !confirmMode) return;
    setIsRestoring(true);
    try {
      await onRestoreBackup(pendingBackup.payload, confirmMode, applySettingsOnMerge);
      setPendingBackup(null);
      setConfirmMode(null);
    } finally {
      setIsRestoring(false);
    }
  };

  const timezoneOptions = COMMON_TIMEZONES.includes(timezone as (typeof COMMON_TIMEZONES)[number])
    ? COMMON_TIMEZONES
    : [timezone, ...COMMON_TIMEZONES];

  return (
    <div className="max-w-3xl space-y-6">
      {/* 1. Shop profile & formatting preferences */}
      <section className="ui-card p-6">
        <h2 className="text-base font-semibold text-ink">Shop preferences</h2>
        <p className="mt-1 text-sm text-ink-secondary">
          Customize how your shop name, dates, and Pakistani Rupee amounts are displayed. Changing display preferences never modifies stored transaction values.
        </p>

        <form onSubmit={(e) => void handleSaveProfile(e)} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="set-shop-name"
              className="mb-1.5 block text-xs font-medium text-ink-secondary"
            >
              Shop name
            </label>
            <input
              id="set-shop-name"
              type="text"
              maxLength={80}
              required
              value={shopName}
              onChange={(e) => setShopName(e.target.value)}
              className="ui-input h-10 px-3 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="set-currency"
                className="mb-1.5 block text-xs font-medium text-ink-secondary"
              >
                Currency display
              </label>
              <select
                id="set-currency"
                value={currencyDisplay}
                onChange={(e) => setCurrencyDisplay(e.target.value as CurrencyDisplayOption)}
                className="ui-input h-10 px-3 text-sm"
              >
                <option value="Rs.">Rs. (default)</option>
                <option value="PKR">PKR</option>
              </select>
              <p className="mt-1 font-mono text-xs tabular-nums text-ink-muted">
                Preview: {formatCurrency(125000, currencyDisplay)}
              </p>
            </div>

            <div>
              <label
                htmlFor="set-date-format"
                className="mb-1.5 block text-xs font-medium text-ink-secondary"
              >
                Date format
              </label>
              <select
                id="set-date-format"
                value={dateFormat}
                onChange={(e) => setDateFormat(e.target.value as DateFormatOption)}
                className="ui-input h-10 px-3 text-sm"
              >
                <option value="DD-MM-YYYY">DD-MM-YYYY (default)</option>
                <option value="DD/MM/YYYY">DD/MM/YYYY</option>
                <option value="YYYY-MM-DD">YYYY-MM-DD</option>
              </select>
              <p className="mt-1 font-mono text-xs tabular-nums text-ink-muted">
                Preview: {formatDisplayDate(todayIso, dateFormat)}
              </p>
            </div>

            <div>
              <label
                htmlFor="set-timezone"
                className="mb-1.5 block text-xs font-medium text-ink-secondary"
              >
                Business timezone
              </label>
              <select
                id="set-timezone"
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                className="ui-input h-10 px-3 text-sm"
              >
                {timezoneOptions.map((tz) => (
                  <option key={tz} value={tz}>
                    {tz === DEFAULT_TIMEZONE ? `${tz} (default)` : tz}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={isSavingProfile}
              className="ui-btn-primary min-h-[40px] px-5 py-2 text-sm"
            >
              {isSavingProfile ? 'Saving…' : 'Save preferences'}
            </button>
          </div>
        </form>
      </section>

      {/* 2. Appearance — 4 distinct full-interface themes */}
      <section className="ui-card p-6">
        <div>
          <h2 className="text-base font-semibold text-ink">Appearance</h2>
          <p className="mt-1 text-sm text-ink-secondary">
            Choose a theme to change colors, typography, button styles, surfaces, and charts across the entire app. Printed reports always stay clean black-on-white.
          </p>
        </div>

        <div
          role="radiogroup"
          aria-label="Theme selection"
          className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2"
        >
          {THEME_OPTIONS.map((id) => (
            <ThemePreviewCard
              key={id}
              meta={THEMES[id]}
              selected={settings.theme === id}
              onSelect={() => void onSelectTheme(id)}
            />
          ))}
        </div>
      </section>

      {/* 3. Database backup & restoration */}
      <section className="ui-card p-6">
        <h2 className="text-base font-semibold text-ink">Database backup and restoration</h2>
        <p className="mt-1 font-mono text-xs tabular-nums text-ink-muted">
          Currently stored locally: {sales.length} {sales.length === 1 ? 'sale' : 'sales'} ·{' '}
          {notes.length} {notes.length === 1 ? 'note' : 'notes'}
        </p>

        <div className="ui-divider-y mt-4 flex items-start gap-2.5 py-3.5 text-xs leading-relaxed text-ink-secondary">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warn-ink" aria-hidden="true" />
          <p>
            Records are stored in this browser using IndexedDB and stay available across page refreshes and restarts. However, local browser storage does not protect against device failure, theft, or clearing browser site data. Export a JSON backup regularly and keep a copy outside this browser.
          </p>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleExportJson}
            className="ui-btn-primary min-h-[40px] px-4 py-2 text-sm"
          >
            <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Download JSON backup</span>
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            className="ui-btn-secondary min-h-[40px] px-4 py-2 text-sm"
          >
            <FileSpreadsheet className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Export sales CSV</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="ui-btn-secondary min-h-[40px] px-4 py-2 text-sm"
          >
            <Upload className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Import JSON backup</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={(e) => void handleFileSelected(e)}
            className="sr-only"
            aria-label="Select JSON backup file"
          />
        </div>

        {backupErrors.length > 0 && (
          <div
            role="alert"
            className="mt-5 rounded-[var(--t-radius-control)] border border-danger-line bg-danger-soft p-4 text-sm text-danger-ink"
          >
            <p className="font-semibold">Backup validation failed</p>
            <p className="mt-0.5 text-xs">
              Your existing records were not modified. Fix or choose a valid backup file.
            </p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-xs">
              {backupErrors.map((err, i) => (
                <li key={i}>{err}</li>
              ))}
            </ul>
          </div>
        )}

        {pendingBackup && (
          <div className="ui-divider-t mt-5 space-y-4 pt-5">
            <div className="flex items-start gap-2.5">
              <CheckCircle2
                className="mt-0.5 h-4 w-4 shrink-0 text-accent-ink"
                aria-hidden="true"
              />
              <div className="text-sm">
                <p className="font-semibold text-ink">
                  Backup file verified: {pendingBackup.filename}
                </p>
                <p className="mt-0.5 font-mono text-xs tabular-nums text-ink-secondary">
                  {pendingBackup.summary.salesCount} sales · {pendingBackup.summary.notesCount} notes · Exported{' '}
                  {formatTimestamp(
                    pendingBackup.summary.exportedAt,
                    settings.timezone,
                    settings.dateFormat,
                  )}
                </p>
              </div>
            </div>

            {pendingBackup.summary.hasSettings && (
              <label className="flex cursor-pointer items-center gap-2 text-xs text-ink-secondary">
                <input
                  type="checkbox"
                  checked={applySettingsOnMerge}
                  onChange={(e) => setApplySettingsOnMerge(e.target.checked)}
                  className="h-4 w-4"
                />
                <span>Also apply shop settings when merging</span>
              </label>
            )}

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmMode('merge')}
                className="ui-btn-primary min-h-[40px] px-4 py-2 text-sm"
              >
                Merge (keep existing)
              </button>
              <button
                type="button"
                onClick={() => setConfirmMode('replace')}
                className="ui-btn-ghost-danger min-h-[40px] px-4 py-2 text-sm"
              >
                Replace all existing data
              </button>
              <button
                type="button"
                onClick={() => setPendingBackup(null)}
                className="min-h-[40px] px-3 py-2 text-sm font-medium text-ink-secondary hover:text-ink"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </section>

      {/* 4. Offline & installation */}
      <section className="ui-card p-6">
        <h2 className="text-base font-semibold text-ink">Offline use and installation</h2>
        <p className="mt-1 text-sm text-ink-secondary">
          Once loaded, this application continues working without an internet connection. Connection state: {isOnline ? 'Online' : 'Offline'}.
        </p>
        <div className="mt-4">
          <PWAInstallButton variant="settings" />
        </div>
      </section>

      <ConfirmDialog
        open={confirmMode === 'merge' && Boolean(pendingBackup)}
        tone="primary"
        title="Merge backup into existing database?"
        description="Only records with new transaction or note IDs will be added. Existing sales and notes on this device will not be overwritten."
        details={
          pendingBackup
            ? `File: ${pendingBackup.filename} · ${pendingBackup.summary.salesCount} sales · ${pendingBackup.summary.notesCount} notes`
            : undefined
        }
        confirmLabel="Confirm merge"
        isBusy={isRestoring}
        onConfirm={executeRestore}
        onCancel={() => setConfirmMode(null)}
      />

      <ConfirmDialog
        open={confirmMode === 'replace' && Boolean(pendingBackup)}
        tone="danger"
        title="Replace all existing shop data?"
        description={`This will permanently remove your current ${sales.length} sales and ${notes.length} notes and replace them with the contents of this backup file.`}
        details={
          pendingBackup
            ? `File: ${pendingBackup.filename} · ${pendingBackup.summary.salesCount} sales · ${pendingBackup.summary.notesCount} notes`
            : undefined
        }
        requireCheckboxLabel="I understand that all current sales and notes on this device will be permanently replaced."
        confirmLabel="Replace all data"
        isBusy={isRestoring}
        onConfirm={executeRestore}
        onCancel={() => setConfirmMode(null)}
      />
    </div>
  );
}

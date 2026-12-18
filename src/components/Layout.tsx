import { useEffect, useState } from 'react';
import {
  BarChart3,
  Coffee,
  Compass,
  FileSpreadsheet,
  History,
  LayoutDashboard,
  Menu,
  Moon,
  NotebookPen,
  Plus,
  PlusCircle,
  Settings,
  Sun,
  WifiOff,
  X,
} from 'lucide-react';
import { formatDisplayDate } from '../core/dates';
import { getThemeMeta } from '../core/themes';
import type { ISODateString, NavSection, ShopSettings, ThemeOption } from '../core/types';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { BrandMark } from './ui/BrandMark';
import { PWAInstallButton } from './ui/PWAInstallButton';

interface NavItem {
  id: NavSection;
  label: string;
  icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
}

const NAV_ITEMS: readonly NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'add-sale', label: 'Add Sale', icon: PlusCircle },
  { id: 'history', label: 'Sales History', icon: History },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'reports', label: 'Daily Reports', icon: FileSpreadsheet },
  { id: 'notes', label: 'Business Notes', icon: NotebookPen },
  { id: 'settings', label: 'Settings', icon: Settings },
];

const SECTION_TITLES: Record<NavSection, string> = {
  dashboard: 'Dashboard',
  'add-sale': 'Add Sale',
  history: 'Sales History',
  analytics: 'Analytics',
  reports: 'Daily Reports',
  notes: 'Business Notes',
  settings: 'Settings',
};

const THEME_ICONS: Record<ThemeOption, React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>> = {
  dark: Moon,
  light: Sun,
  cafe: Coffee,
  blueprint: Compass,
};

interface LayoutProps {
  activeSection: NavSection;
  onNavigate: (section: NavSection) => void;
  settings: ShopSettings;
  todayIso: ISODateString;
  onCycleTheme: () => void;
  storageError: string | null;
  children: React.ReactNode;
}

export function Layout({
  activeSection,
  onNavigate,
  settings,
  todayIso,
  onCycleTheme,
  storageError,
  children,
}: LayoutProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const isOnline = useOnlineStatus();
  const themeMeta = getThemeMeta(settings.theme);
  const ThemeIcon = THEME_ICONS[themeMeta.id];

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen]);

  const handleSelect = (section: NavSection) => {
    onNavigate(section);
    setMobileOpen(false);
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-sidebar text-ink transition-colors duration-150">
      <div className="ui-divider-b flex h-14 items-center justify-between gap-2 px-4">
        <button
          type="button"
          onClick={() => handleSelect('dashboard')}
          className="flex min-w-0 items-center gap-2.5 text-left"
        >
          <BrandMark theme={settings.theme} className="h-7 w-7 shrink-0" />
          <span className="truncate font-display text-sm font-semibold text-ink">
            {settings.shopName}
          </span>
        </button>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          aria-label="Close navigation menu"
          className="ui-icon-btn p-1.5 text-ink-secondary hover:bg-hover hover:text-ink lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav aria-label="Primary navigation" className="flex-1 overflow-y-auto px-3 py-4">
        <ul className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => handleSelect(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`ui-nav-item flex min-h-[40px] w-full items-center gap-3 px-3 py-2 text-sm whitespace-nowrap ${
                    isActive
                      ? 'ui-nav-item-active'
                      : 'font-medium text-ink-secondary hover:bg-hover hover:text-ink'
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      isActive ? 'text-accent-ink' : 'text-ink-muted'
                    }`}
                    aria-hidden={true}
                  />
                  <span className="truncate">{item.label}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="ui-divider-t space-y-2 p-3">
        <PWAInstallButton variant="sidebar" />
        <button
          type="button"
          onClick={onCycleTheme}
          title="Switch theme (or browse all themes in Settings)"
          aria-label={`Switch theme, currently ${themeMeta.label}`}
          className="ui-nav-item flex min-h-[40px] w-full items-center justify-between gap-2 px-3 py-2 text-xs font-medium text-ink-secondary hover:bg-hover hover:text-ink whitespace-nowrap"
        >
          <span className="flex items-center gap-2.5">
            <ThemeIcon className="h-4 w-4 shrink-0 text-accent-ink" aria-hidden={true} />
            <span>{themeMeta.label}</span>
          </span>
          <span className="text-[11px] text-ink-muted">Switch</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="app-shell flex min-h-screen bg-canvas text-ink">
      {/* Desktop persistent sidebar */}
      <aside className="no-print hidden w-60 shrink-0 border-r border-line lg:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile slide-over sidebar */}
      {mobileOpen && (
        <div
          className="no-print fixed inset-0 z-40 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div
            className="fixed inset-0 bg-black/60"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-64 max-w-[82vw] border-r border-line">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main content shell */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="ui-header no-print sticky top-0 z-20 flex h-14 items-center justify-between gap-4 px-4 backdrop-blur-xs sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="ui-icon-btn flex h-10 w-10 shrink-0 items-center justify-center text-ink-secondary hover:bg-hover hover:text-ink lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex min-w-0 items-baseline gap-2.5">
              <h1 className="truncate font-display text-base font-semibold text-ink sm:text-lg">
                {SECTION_TITLES[activeSection]}
              </h1>
              <span className="hidden font-mono text-xs tabular-nums text-ink-muted sm:inline whitespace-nowrap">
                {formatDisplayDate(todayIso, settings.dateFormat)}
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-3">
            {activeSection !== 'add-sale' && (
              <button
                type="button"
                onClick={() => onNavigate('add-sale')}
                className="ui-btn-primary min-h-[38px] px-4 py-2 text-xs shrink-0 sm:text-sm"
              >
                <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Add sale</span>
              </button>
            )}
          </div>
        </header>

        {!isOnline && (
          <div
            role="status"
            className="no-print flex items-center gap-2 border-b border-warn-line bg-warn-soft px-4 py-2 text-xs font-medium text-warn-ink sm:px-6 lg:px-8"
          >
            <WifiOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Offline mode — sales, notes, and reports continue saving locally on this device.</span>
          </div>
        )}

        {storageError && (
          <div
            role="alert"
            className="no-print border-b border-danger-line bg-danger-soft px-4 py-2.5 text-xs font-medium text-danger-ink sm:px-6 lg:px-8"
          >
            Local database notice: {storageError}
          </div>
        )}

        <main className="mx-auto w-full max-w-[1360px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}

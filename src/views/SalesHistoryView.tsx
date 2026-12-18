import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  FileSpreadsheet,
  Pencil,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  computePeriodTotals,
  consolidateByDay,
  getDistinctMonths,
} from '../core/calculations';
import {
  formatDayAndDate,
  formatDisplayDate,
  formatMonthLabel,
  getMonthRange,
  getQuickDateRange,
  isValidISODate,
} from '../core/dates';
import { buildSalesCsv, triggerFileDownload } from '../core/export';
import { formatCurrency, formatQuantity } from '../core/money';
import type {
  DailySummary,
  ISODateString,
  QuickDatePreset,
  SaleRecord,
  ShopSettings,
} from '../core/types';
import { DateInput } from '../components/ui/DateInput';
import { EmptyState } from '../components/ui/EmptyState';

type HistoryTab = 'transactions' | 'daily';

type SortKey =
  | 'date-desc'
  | 'date-asc'
  | 'total-desc'
  | 'total-asc'
  | 'price-desc'
  | 'price-asc'
  | 'qty-desc'
  | 'qty-asc';

const QUICK_PRESETS: ReadonlyArray<{ id: QuickDatePreset; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'today', label: 'Today' },
  { id: 'yesterday', label: 'Yesterday' },
  { id: 'last-7', label: 'Last 7 days' },
  { id: 'last-30', label: 'Last 30 days' },
  { id: 'this-month', label: 'This month' },
  { id: 'prev-month', label: 'Previous month' },
  { id: 'custom', label: 'Custom' },
];

interface SalesHistoryViewProps {
  sales: readonly SaleRecord[];
  settings: ShopSettings;
  todayIso: ISODateString;
  onInspectSale: (sale: SaleRecord) => void;
  onEditSale: (sale: SaleRecord) => void;
  onDeleteSale: (sale: SaleRecord) => void;
  onNavigateAddSale: () => void;
  onOpenDailyReport: (dateIso: ISODateString) => void;
  onNotify: (type: 'success' | 'error' | 'info', title: string, detail?: string) => void;
}

export function SalesHistoryView({
  sales,
  settings,
  todayIso,
  onInspectSale,
  onEditSale,
  onDeleteSale,
  onNavigateAddSale,
  onOpenDailyReport,
  onNotify,
}: SalesHistoryViewProps) {
  const [tab, setTab] = useState<HistoryTab>('transactions');
  const [searchQuery, setSearchQuery] = useState('');
  const [preset, setPreset] = useState<QuickDatePreset>('all');
  const [selectedMonth, setSelectedMonth] = useState<string>('');
  const [customStart, setCustomStart] = useState<string>(todayIso);
  const [customEnd, setCustomEnd] = useState<string>(todayIso);
  const [sortBy, setSortBy] = useState<SortKey>('date-desc');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [inspectedDayIso, setInspectedDayIso] = useState<ISODateString | null>(null);

  const distinctMonths = useMemo(() => getDistinctMonths(sales), [sales]);

  const activeRange = useMemo<{ start: ISODateString | null; end: ISODateString | null }>(() => {
    if (selectedMonth) return getMonthRange(selectedMonth);
    if (preset === 'custom') {
      const start = isValidISODate(customStart) ? customStart : null;
      const end = isValidISODate(customEnd) ? customEnd : null;
      if (start && end && start > end) return { start: end, end: start };
      return { start, end };
    }
    return getQuickDateRange(preset, todayIso);
  }, [preset, selectedMonth, customStart, customEnd, todayIso]);

  const filteredSales = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sales.filter((s) => {
      if (activeRange.start && s.date < activeRange.start) return false;
      if (activeRange.end && s.date > activeRange.end) return false;
      if (q) {
        const matchName = s.itemNameNormalized.includes(q) || s.itemName.toLowerCase().includes(q);
        const matchId = s.id.toLowerCase().includes(q);
        if (!matchName && !matchId) return false;
      }
      return true;
    });
  }, [sales, activeRange, searchQuery]);

  const sortedSales = useMemo(() => {
    const list = [...filteredSales];
    list.sort((a, b) => {
      switch (sortBy) {
        case 'date-asc':
          if (a.date !== b.date) return a.date < b.date ? -1 : 1;
          return a.createdAt < b.createdAt ? -1 : 1;
        case 'total-desc':
          return b.totalPaisa - a.totalPaisa || (b.date > a.date ? 1 : -1);
        case 'total-asc':
          return a.totalPaisa - b.totalPaisa || (b.date > a.date ? 1 : -1);
        case 'price-desc':
          return b.unitPricePaisa - a.unitPricePaisa || (b.date > a.date ? 1 : -1);
        case 'price-asc':
          return a.unitPricePaisa - b.unitPricePaisa || (b.date > a.date ? 1 : -1);
        case 'qty-desc':
          return b.quantity - a.quantity || (b.date > a.date ? 1 : -1);
        case 'qty-asc':
          return a.quantity - b.quantity || (b.date > a.date ? 1 : -1);
        case 'date-desc':
        default:
          if (a.date !== b.date) return a.date > b.date ? -1 : 1;
          return a.createdAt > b.createdAt ? -1 : 1;
      }
    });
    return list;
  }, [filteredSales, sortBy]);

  const filteredTotals = useMemo(() => computePeriodTotals(filteredSales), [filteredSales]);
  const dailySummaries = useMemo(() => consolidateByDay(filteredSales), [filteredSales]);

  const inspectedDay: DailySummary | null = useMemo(() => {
    if (!inspectedDayIso) return null;
    const dayTxns = sales.filter((s) => s.date === inspectedDayIso);
    if (dayTxns.length === 0) return null;
    return consolidateByDay(dayTxns)[0] ?? null;
  }, [inspectedDayIso, sales]);

  useEffect(() => {
    setPage(1);
  }, [searchQuery, preset, selectedMonth, customStart, customEnd, sortBy, pageSize, tab]);

  const totalPages = Math.max(1, Math.ceil(sortedSales.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedSales = useMemo(() => {
    const startIdx = (safePage - 1) * pageSize;
    return sortedSales.slice(startIdx, startIdx + pageSize);
  }, [sortedSales, safePage, pageSize]);

  const toggleColumnSort = (desc: SortKey, asc: SortKey) => {
    setSortBy((prev) => (prev === desc ? asc : desc));
  };

  const handleExportCsv = () => {
    if (sortedSales.length === 0) {
      onNotify('info', 'Nothing to export', 'No transactions match the current filter.');
      return;
    }
    const csv = buildSalesCsv(sortedSales, settings.dateFormat, settings.timezone);
    const filename = `sales-history-${todayIso}.csv`;
    triggerFileDownload(filename, csv, 'text/csv;charset=utf-8');
    onNotify('success', 'CSV exported', `${sortedSales.length} transactions saved to ${filename}.`);
  };

  const clearFilters = () => {
    setSearchQuery('');
    setPreset('all');
    setSelectedMonth('');
  };

  const hasActiveFilter = Boolean(searchQuery.trim() || preset !== 'all' || selectedMonth);

  if (sales.length === 0) {
    return (
      <div className="ui-card">
        <EmptyState
          title="No historical sales yet"
          description="Every sale you record is stored permanently on this device and becomes searchable here by item name, transaction ID, date, or month."
          actionLabel="Record first sale"
          onAction={onNavigateAddSale}
        />
      </div>
    );
  }

  if (tab === 'daily' && inspectedDay) {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setInspectedDayIso(null)}
            className="ui-btn-secondary min-h-[38px] px-3.5 py-1.5 text-sm"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to daily summaries</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenDailyReport(inspectedDay.date)}
            className="ui-btn-secondary min-h-[38px] px-3.5 py-1.5 text-sm"
          >
            <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
            <span>Open daily report</span>
          </button>
        </div>

        <section className="ui-card p-6">
          <h2 className="text-lg font-semibold text-ink">
            {formatDayAndDate(inspectedDay.date, settings.dateFormat)}
          </h2>
          <p className="mt-1 text-xs text-ink-muted">
            Derived automatically from {inspectedDay.transactionCount} underlying{' '}
            {inspectedDay.transactionCount === 1 ? 'transaction' : 'transactions'}.
          </p>

          <dl className="ui-divider-t mt-5 grid grid-cols-2 gap-6 pt-5 sm:grid-cols-4">
            <div>
              <dt className="text-xs font-medium text-ink-muted">Daily sales revenue</dt>
              <dd className="mt-1 font-mono text-xl font-semibold tabular-nums text-accent-ink">
                {formatCurrency(inspectedDay.revenuePaisa, settings.currencyDisplay)}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-ink-muted">Transactions</dt>
              <dd className="mt-1 font-mono text-xl font-semibold tabular-nums">
                {inspectedDay.transactionCount}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-ink-muted">Total items sold</dt>
              <dd className="mt-1 font-mono text-xl font-semibold tabular-nums">
                {formatQuantity(inspectedDay.quantity)}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-ink-muted">Average transaction</dt>
              <dd className="mt-1 font-mono text-xl font-semibold tabular-nums">
                {formatCurrency(inspectedDay.averageTransactionPaisa, settings.currencyDisplay)}
              </dd>
            </div>
          </dl>
        </section>

        <section className="ui-card overflow-hidden">
          <div className="ui-divider-b px-6 py-4">
            <h3 className="text-sm font-semibold text-ink">Item totals on this date</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line bg-subtle text-xs font-medium text-ink-secondary">
                <tr>
                  <th className="px-6 py-3">Item Name</th>
                  <th className="px-4 py-3 text-right">Sales</th>
                  <th className="px-4 py-3 text-right">Quantity</th>
                  <th className="px-4 py-3 text-right">Avg. Price</th>
                  <th className="px-6 py-3 text-right">Recorded Sales</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {inspectedDay.items.map((item) => (
                  <tr key={item.normalizedName}>
                    <td className="px-6 py-3 font-medium">{item.displayName}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">
                      {item.transactionCount}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">
                      {formatQuantity(item.quantity)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">
                      {formatCurrency(item.averageUnitPricePaisa, settings.currencyDisplay)}
                    </td>
                    <td className="px-6 py-3 text-right font-mono font-semibold tabular-nums">
                      {formatCurrency(item.revenuePaisa, settings.currencyDisplay)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="ui-card overflow-hidden">
          <div className="ui-divider-b px-6 py-4">
            <h3 className="text-sm font-semibold text-ink">Underlying transactions</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line bg-subtle text-xs font-medium text-ink-secondary">
                <tr>
                  <th className="px-6 py-3">Transaction ID</th>
                  <th className="px-4 py-3">Item Name</th>
                  <th className="px-4 py-3 text-right">Quantity</th>
                  <th className="px-4 py-3 text-right">Price</th>
                  <th className="px-4 py-3 text-right">Total</th>
                  <th className="px-6 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {inspectedDay.transactions.map((sale) => (
                  <tr key={sale.id} className="transition-colors hover:bg-hover/60">
                    <td className="px-6 py-3 font-mono text-xs text-ink-secondary">{sale.id}</td>
                    <td className="px-4 py-3 font-medium">{sale.itemName}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">
                      {formatQuantity(sale.quantity)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">
                      {formatCurrency(sale.unitPricePaisa, settings.currencyDisplay)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums">
                      {formatCurrency(sale.totalPaisa, settings.currencyDisplay)}
                    </td>
                    <td className="px-6 py-2 text-right">
                      <div className="inline-flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => onInspectSale(sale)}
                          aria-label={`View ${sale.itemName}`}
                          className="ui-icon-btn p-2 text-ink-secondary hover:bg-hover hover:text-ink"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onEditSale(sale)}
                          aria-label={`Edit ${sale.itemName}`}
                          className="ui-icon-btn p-2 text-ink-secondary hover:bg-hover hover:text-ink"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteSale(sale)}
                          aria-label={`Delete ${sale.itemName}`}
                          className="ui-icon-btn p-2 text-danger-ink hover:bg-danger-soft"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="tablist" aria-label="History view mode" className="ui-segmented">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'transactions'}
            onClick={() => {
              setTab('transactions');
              setInspectedDayIso(null);
            }}
            className={`ui-segmented-btn min-h-[34px] px-3.5 py-1.5 text-xs sm:text-sm ${
              tab === 'transactions'
                ? 'ui-segmented-btn-active'
                : 'text-ink-secondary hover:text-ink'
            }`}
          >
            All transactions
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'daily'}
            onClick={() => setTab('daily')}
            className={`ui-segmented-btn min-h-[34px] px-3.5 py-1.5 text-xs sm:text-sm ${
              tab === 'daily' ? 'ui-segmented-btn-active' : 'text-ink-secondary hover:text-ink'
            }`}
          >
            Daily summaries
          </button>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="ui-btn-secondary min-h-[38px] px-4 py-2 text-xs sm:text-sm"
        >
          <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Export CSV</span>
        </button>
      </div>

      <section className="ui-card p-4 sm:p-5">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="relative md:col-span-5">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-muted"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Search by item name or transaction ID"
              placeholder="Search item name or transaction ID…"
              className="ui-input h-10 pr-8 pl-9 text-sm"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="ui-icon-btn absolute top-1/2 right-2 -translate-y-1/2 p-1 text-ink-muted hover:text-ink"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="md:col-span-3">
            <select
              aria-label="Filter by month"
              value={selectedMonth}
              onChange={(e) => {
                setSelectedMonth(e.target.value);
                if (e.target.value) setPreset('all');
              }}
              className="ui-input h-10 px-3 text-sm"
            >
              <option value="">All months</option>
              {distinctMonths.map((ym) => (
                <option key={ym} value={ym}>
                  {formatMonthLabel(ym)}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-4">
            <select
              aria-label="Sort transactions"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortKey)}
              className="ui-input h-10 px-3 text-sm"
            >
              <option value="date-desc">Date: Newest first</option>
              <option value="date-asc">Date: Oldest first</option>
              <option value="total-desc">Total: Highest first</option>
              <option value="total-asc">Total: Lowest first</option>
              <option value="price-desc">Unit price: Highest first</option>
              <option value="price-asc">Unit price: Lowest first</option>
              <option value="qty-desc">Quantity: Highest first</option>
              <option value="qty-asc">Quantity: Lowest first</option>
            </select>
          </div>
        </div>

        <div
          className="mt-3 flex flex-wrap items-center gap-1.5"
          role="group"
          aria-label="Quick date filters"
        >
          {QUICK_PRESETS.map((item) => {
            const active = !selectedMonth && preset === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setSelectedMonth('');
                  setPreset(item.id);
                }}
                aria-pressed={active}
                className={`ui-filter-btn min-h-[34px] px-3 py-1 text-xs ${
                  active ? 'ui-filter-btn-active' : ''
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {preset === 'custom' && !selectedMonth && (
          <div className="ui-divider-t mt-3 grid max-w-lg grid-cols-1 gap-3 pt-3 sm:grid-cols-2">
            <div>
              <label htmlFor="hist-from" className="mb-1 block text-xs font-medium text-ink-muted">
                From date
              </label>
              <DateInput
                id="hist-from"
                value={customStart}
                onChange={setCustomStart}
                dateFormat={settings.dateFormat}
              />
            </div>
            <div>
              <label htmlFor="hist-to" className="mb-1 block text-xs font-medium text-ink-muted">
                To date
              </label>
              <DateInput
                id="hist-to"
                value={customEnd}
                onChange={setCustomEnd}
                dateFormat={settings.dateFormat}
              />
            </div>
          </div>
        )}
      </section>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-secondary sm:text-sm">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <span className="font-mono tabular-nums text-ink">
            {filteredTotals.transactionCount}{' '}
            {filteredTotals.transactionCount === 1 ? 'record' : 'records'}
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">
            {formatQuantity(filteredTotals.quantity)} units
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Recorded sales:{' '}
            <strong className="font-mono font-semibold tabular-nums text-ink">
              {formatCurrency(filteredTotals.revenuePaisa, settings.currencyDisplay)}
            </strong>
          </span>
        </div>
        {hasActiveFilter && (
          <button
            type="button"
            onClick={clearFilters}
            className="text-xs font-medium text-accent-ink hover:underline"
          >
            Reset filters
          </button>
        )}
      </div>

      <section className="ui-card overflow-hidden">
        {filteredSales.length === 0 ? (
          <EmptyState
            compact
            title="No matching records"
            description="No stored transactions match your current search term or date filter."
            actionLabel="Reset filters"
            onAction={clearFilters}
          />
        ) : tab === 'daily' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line bg-subtle text-xs font-medium text-ink-secondary">
                <tr>
                  <th className="px-5 py-3">Date</th>
                  <th className="px-4 py-3 text-right">Transactions</th>
                  <th className="px-4 py-3 text-right">Items Sold</th>
                  <th className="px-4 py-3 text-right">Avg. Transaction</th>
                  <th className="px-4 py-3 text-right">Daily Revenue</th>
                  <th className="px-5 py-3 text-right">Inspect</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {dailySummaries.map((day) => (
                  <tr key={day.date} className="transition-colors hover:bg-hover/60">
                    <td className="px-5 py-3 font-mono text-sm tabular-nums whitespace-nowrap">
                      {formatDisplayDate(day.date, settings.dateFormat)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">
                      {day.transactionCount}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">
                      {formatQuantity(day.quantity)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">
                      {formatCurrency(day.averageTransactionPaisa, settings.currencyDisplay)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums">
                      {formatCurrency(day.revenuePaisa, settings.currencyDisplay)}
                    </td>
                    <td className="px-5 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => setInspectedDayIso(day.date)}
                        className="text-xs font-medium text-accent-ink hover:underline whitespace-nowrap"
                      >
                        Open day
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-line bg-subtle text-xs font-medium text-ink-secondary">
                  <tr>
                    <th className="px-5 py-3">
                      <button
                        type="button"
                        onClick={() => toggleColumnSort('date-desc', 'date-asc')}
                        className="inline-flex items-center gap-1 hover:text-ink"
                      >
                        <span>Date</span>
                        <ArrowUpDown className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </th>
                    <th className="px-4 py-3">Item Name</th>
                    <th className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => toggleColumnSort('qty-desc', 'qty-asc')}
                        className="inline-flex items-center justify-end gap-1 hover:text-ink"
                      >
                        <span>Quantity</span>
                        <ArrowUpDown className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </th>
                    <th className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => toggleColumnSort('price-desc', 'price-asc')}
                        className="inline-flex items-center justify-end gap-1 hover:text-ink"
                      >
                        <span>Price</span>
                        <ArrowUpDown className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </th>
                    <th className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => toggleColumnSort('total-desc', 'total-asc')}
                        className="inline-flex items-center justify-end gap-1 hover:text-ink"
                      >
                        <span>Total</span>
                        <ArrowUpDown className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {pagedSales.map((sale) => (
                    <tr key={sale.id} className="transition-colors hover:bg-hover/60">
                      <td className="px-5 py-2.5 font-mono text-xs tabular-nums whitespace-nowrap text-ink-secondary">
                        {formatDisplayDate(sale.date, settings.dateFormat)}
                      </td>
                      <td className="max-w-[300px] px-4 py-2.5">
                        <button
                          type="button"
                          onClick={() => onInspectSale(sale)}
                          className="block w-full truncate text-left font-medium text-ink hover:text-accent-ink"
                        >
                          {sale.itemName}
                        </button>
                        <span className="block truncate font-mono text-[11px] text-ink-muted">
                          {sale.id}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                        {formatQuantity(sale.quantity)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                        {formatCurrency(sale.unitPricePaisa, settings.currencyDisplay)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono font-semibold tabular-nums whitespace-nowrap">
                        {formatCurrency(sale.totalPaisa, settings.currencyDisplay)}
                      </td>
                      <td className="px-5 py-1.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => onInspectSale(sale)}
                            aria-label={`View transaction ${sale.id}`}
                            className="ui-icon-btn p-2 text-ink-secondary hover:bg-hover hover:text-ink"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onEditSale(sale)}
                            aria-label={`Edit transaction ${sale.id}`}
                            className="ui-icon-btn p-2 text-ink-secondary hover:bg-hover hover:text-ink"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteSale(sale)}
                            aria-label={`Delete transaction ${sale.id}`}
                            className="ui-icon-btn p-2 text-danger-ink hover:bg-danger-soft"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <ul className="divide-y divide-line md:hidden">
              {pagedSales.map((sale) => (
                <li key={sale.id} className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => onInspectSale(sale)}
                        className="truncate text-left text-sm font-medium text-ink"
                      >
                        {sale.itemName}
                      </button>
                      <p className="mt-0.5 font-mono text-xs tabular-nums text-ink-muted">
                        {formatDisplayDate(sale.date, settings.dateFormat)} ·{' '}
                        {formatQuantity(sale.quantity)} ×{' '}
                        {formatCurrency(sale.unitPricePaisa, settings.currencyDisplay)}
                      </p>
                      <p className="mt-0.5 font-mono text-[11px] text-ink-muted">{sale.id}</p>
                    </div>
                    <span className="shrink-0 font-mono text-sm font-semibold tabular-nums">
                      {formatCurrency(sale.totalPaisa, settings.currencyDisplay)}
                    </span>
                  </div>
                  <div className="mt-3 flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => onInspectSale(sale)}
                      className="ui-btn-secondary min-h-[36px] px-3 py-1 text-xs"
                    >
                      Details
                    </button>
                    <button
                      type="button"
                      onClick={() => onEditSale(sale)}
                      className="ui-btn-secondary min-h-[36px] px-3 py-1 text-xs"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteSale(sale)}
                      className="ui-btn-ghost-danger min-h-[36px] px-3 py-1 text-xs"
                    >
                      Delete
                    </button>
                  </div>
                </li>
              ))}
            </ul>

            <div className="ui-divider-t flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-xs text-ink-secondary">
              <div className="flex items-center gap-2">
                <span>Rows per page</span>
                <select
                  aria-label="Rows per page"
                  value={pageSize}
                  onChange={(e) => setPageSize(Number(e.target.value))}
                  className="ui-input h-8 w-auto px-2 text-xs"
                >
                  <option value={25}>25</option>
                  <option value={50}>50</option>
                  <option value={100}>100</option>
                </select>
              </div>

              <div className="flex items-center gap-3">
                <span className="font-mono tabular-nums">
                  {(safePage - 1) * pageSize + 1}–
                  {Math.min(safePage * pageSize, sortedSales.length)} of {sortedSales.length}
                </span>
                <div className="inline-flex items-center gap-1">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    aria-label="Previous page"
                    className="ui-btn-secondary h-8 w-8 p-0"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    aria-label="Next page"
                    className="ui-btn-secondary h-8 w-8 p-0"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          </>
        )}
      </section>
    </div>
  );
}

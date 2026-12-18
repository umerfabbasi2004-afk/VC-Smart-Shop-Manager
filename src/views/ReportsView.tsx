import { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Printer,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { generatePeriodReport } from '../core/calculations';
import {
  addDays,
  formatDisplayDate,
  formatFullMonthLabel,
  formatTimestamp,
  isValidISODate,
  shiftYearMonth,
} from '../core/dates';
import { buildReportCsv, triggerFileDownload } from '../core/export';
import { formatCurrency, formatQuantity } from '../core/money';
import type {
  ISODateString,
  ReportMode,
  SaleRecord,
  ShopSettings,
} from '../core/types';
import { DateInput } from '../components/ui/DateInput';
import { EmptyState } from '../components/ui/EmptyState';

const REPORT_MODES: ReadonlyArray<{ id: ReportMode; label: string }> = [
  { id: 'daily', label: 'Daily' },
  { id: 'weekly', label: 'Weekly' },
  { id: 'monthly', label: 'Monthly' },
  { id: 'custom', label: 'Custom period' },
];

interface ReportsViewProps {
  sales: readonly SaleRecord[];
  settings: ShopSettings;
  todayIso: ISODateString;
  initialDate?: ISODateString | null;
  onNavigateAddSale: () => void;
  onNotify: (type: 'success' | 'error' | 'info', title: string, detail?: string) => void;
}

export function ReportsView({
  sales,
  settings,
  todayIso,
  initialDate,
  onNavigateAddSale,
  onNotify,
}: ReportsViewProps) {
  const [mode, setMode] = useState<ReportMode>('daily');
  const [dailyDate, setDailyDate] = useState<string>(initialDate ?? todayIso);
  const [weeklyAnchor, setWeeklyAnchor] = useState<string>(todayIso);
  const [monthYM, setMonthYM] = useState<string>(todayIso.slice(0, 7));
  const [customStart, setCustomStart] = useState<string>(addDays(todayIso, -6));
  const [customEnd, setCustomEnd] = useState<string>(todayIso);
  const [showTransactions, setShowTransactions] = useState(true);

  useEffect(() => {
    if (initialDate && isValidISODate(initialDate)) {
      setMode('daily');
      setDailyDate(initialDate);
    }
  }, [initialDate]);

  const safeParams = useMemo(
    () => ({
      dailyDate: isValidISODate(dailyDate) ? dailyDate : todayIso,
      weeklyAnchorDate: isValidISODate(weeklyAnchor) ? weeklyAnchor : todayIso,
      monthYM: /^\d{4}-\d{2}$/.test(monthYM) ? monthYM : todayIso.slice(0, 7),
      customStart: isValidISODate(customStart) ? customStart : todayIso,
      customEnd: isValidISODate(customEnd) ? customEnd : todayIso,
    }),
    [dailyDate, weeklyAnchor, monthYM, customStart, customEnd, todayIso],
  );

  const report = useMemo(
    () =>
      generatePeriodReport(
        sales,
        mode,
        safeParams,
        settings.dateFormat,
        settings.currencyDisplay,
      ),
    [sales, mode, safeParams, settings.dateFormat, settings.currencyDisplay],
  );

  const handleExportCsv = () => {
    const csv = buildReportCsv(
      report,
      settings.shopName,
      settings.dateFormat,
      settings.currencyDisplay,
      settings.timezone,
    );
    const filename = `${mode}-report-${report.startDate}${
      report.startDate !== report.endDate ? `-to-${report.endDate}` : ''
    }.csv`;
    triggerFileDownload(filename, csv, 'text/csv;charset=utf-8');
    onNotify('success', 'Report exported', `Saved ${filename}.`);
  };

  const cur = settings.currencyDisplay;
  const df = settings.dateFormat;

  return (
    <div className="space-y-6">
      <div className="no-print space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div role="tablist" aria-label="Report period type" className="ui-segmented">
            {REPORT_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                role="tab"
                aria-selected={mode === m.id}
                onClick={() => setMode(m.id)}
                className={`ui-segmented-btn min-h-[34px] px-3 py-1.5 text-xs sm:text-sm ${
                  mode === m.id ? 'ui-segmented-btn-active' : 'text-ink-secondary hover:text-ink'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleExportCsv}
              className="ui-btn-secondary min-h-[38px] px-3.5 py-2 text-xs sm:text-sm"
            >
              <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="ui-btn-primary min-h-[38px] px-4 py-2 text-xs sm:text-sm"
            >
              <Printer className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Print report</span>
            </button>
          </div>
        </div>

        <div className="ui-card flex flex-wrap items-end justify-between gap-4 p-4">
          {mode === 'daily' && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                aria-label="Previous day"
                onClick={() => setDailyDate(addDays(safeParams.dailyDate, -1))}
                className="ui-btn-secondary h-10 w-10 p-0"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <div className="w-44">
                <DateInput
                  value={dailyDate}
                  onChange={setDailyDate}
                  dateFormat={df}
                  ariaLabel="Report date"
                />
              </div>
              <button
                type="button"
                aria-label="Next day"
                onClick={() => setDailyDate(addDays(safeParams.dailyDate, 1))}
                className="ui-btn-secondary h-10 w-10 p-0"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
              {safeParams.dailyDate !== todayIso && (
                <button
                  type="button"
                  onClick={() => setDailyDate(todayIso)}
                  className="ml-1 text-xs font-medium text-accent-ink hover:underline"
                >
                  Today
                </button>
              )}
            </div>
          )}

          {mode === 'weekly' && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                aria-label="Previous week"
                onClick={() => setWeeklyAnchor(addDays(safeParams.weeklyAnchorDate, -7))}
                className="ui-btn-secondary h-10 w-10 p-0"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <div className="w-44">
                <DateInput
                  value={weeklyAnchor}
                  onChange={setWeeklyAnchor}
                  dateFormat={df}
                  ariaLabel="Any date in target week"
                />
              </div>
              <button
                type="button"
                aria-label="Next week"
                onClick={() => setWeeklyAnchor(addDays(safeParams.weeklyAnchorDate, 7))}
                className="ui-btn-secondary h-10 w-10 p-0"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
              <span className="ml-2 text-xs text-ink-muted">{report.periodLabel}</span>
            </div>
          )}

          {mode === 'monthly' && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                aria-label="Previous month"
                onClick={() => setMonthYM(shiftYearMonth(safeParams.monthYM, -1))}
                className="ui-btn-secondary h-10 w-10 p-0"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <input
                type="month"
                aria-label="Report month"
                value={safeParams.monthYM}
                onChange={(e) => {
                  if (e.target.value) setMonthYM(e.target.value);
                }}
                className="ui-input h-10 w-auto px-3 font-mono text-sm"
              />
              <button
                type="button"
                aria-label="Next month"
                onClick={() => setMonthYM(shiftYearMonth(safeParams.monthYM, 1))}
                className="ui-btn-secondary h-10 w-10 p-0"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
              <span className="ml-2 text-xs text-ink-muted">
                {formatFullMonthLabel(safeParams.monthYM)}
              </span>
            </div>
          )}

          {mode === 'custom' && (
            <div className="flex flex-wrap items-end gap-3">
              <div className="w-44">
                <label htmlFor="rep-start" className="mb-1 block text-xs font-medium text-ink-muted">
                  From
                </label>
                <DateInput
                  id="rep-start"
                  value={customStart}
                  onChange={setCustomStart}
                  dateFormat={df}
                />
              </div>
              <div className="w-44">
                <label htmlFor="rep-end" className="mb-1 block text-xs font-medium text-ink-muted">
                  To
                </label>
                <DateInput
                  id="rep-end"
                  value={customEnd}
                  onChange={setCustomEnd}
                  dateFormat={df}
                />
              </div>
            </div>
          )}

          <label className="flex cursor-pointer items-center gap-2 text-xs text-ink-secondary">
            <input
              type="checkbox"
              checked={showTransactions}
              onChange={(e) => setShowTransactions(e.target.checked)}
              className="h-4 w-4"
            />
            <span>Show individual transactions</span>
          </label>
        </div>
      </div>

      <article className="print-report ui-card p-6 sm:p-8">
        <header className="ui-divider-b flex flex-wrap items-start justify-between gap-4 pb-5">
          <div>
            <p className="text-xs font-medium text-ink-muted">{settings.shopName}</p>
            <h2 className="mt-1 text-xl font-semibold text-ink">{report.title}</h2>
            <p className="mt-1 text-sm text-ink-secondary">Period: {report.periodLabel}</p>
          </div>
          <div className="text-left text-xs text-ink-muted sm:text-right">
            <p className="font-mono tabular-nums">
              Generated {formatTimestamp(report.generatedAt, settings.timezone, df)}
            </p>
            <p className="mt-0.5">Timezone: {settings.timezone}</p>
            <p className="mt-1">Recorded sales revenue only (profit not calculated).</p>
          </div>
        </header>

        <dl className="print-avoid-break ui-divider-b grid grid-cols-2 gap-6 py-6 sm:grid-cols-4">
          <div>
            <dt className="text-xs font-medium text-ink-muted">Total sales revenue</dt>
            <dd className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-accent-ink">
              {formatCurrency(report.totals.revenuePaisa, cur)}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-ink-muted">Total quantity sold</dt>
            <dd className="mt-1.5 font-mono text-2xl font-semibold tabular-nums">
              {formatQuantity(report.totals.quantity)}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-ink-muted">Total transactions</dt>
            <dd className="mt-1.5 font-mono text-2xl font-semibold tabular-nums">
              {report.totals.transactionCount}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-ink-muted">Average transaction value</dt>
            <dd className="mt-1.5 font-mono text-2xl font-semibold tabular-nums">
              {formatCurrency(report.totals.averageTransactionPaisa, cur)}
            </dd>
          </div>
        </dl>

        <div className="print-avoid-break ui-divider-b grid grid-cols-1 gap-6 py-6 md:grid-cols-2">
          <div>
            <h3 className="text-sm font-semibold text-ink">Period comparison</h3>
            {report.comparison ? (
              <div className="mt-2.5 space-y-2 text-sm">
                <p className="text-xs text-ink-muted">{report.comparison.basisDescription}</p>
                <div className="flex flex-wrap items-center gap-2 font-mono tabular-nums">
                  {report.comparison.revenueDeltaPaisa > 0n ? (
                    <TrendingUp className="h-4 w-4 text-accent-ink" aria-hidden="true" />
                  ) : report.comparison.revenueDeltaPaisa < 0n ? (
                    <TrendingDown className="h-4 w-4 text-danger-ink" aria-hidden="true" />
                  ) : null}
                  <span
                    className={`font-semibold ${
                      report.comparison.revenueDeltaPaisa > 0n
                        ? 'text-accent-ink'
                        : report.comparison.revenueDeltaPaisa < 0n
                          ? 'text-danger-ink'
                          : 'text-ink'
                    }`}
                  >
                    {formatCurrency(report.comparison.revenueDeltaPaisa, cur, {
                      showPlusSign: true,
                    })}
                    {report.comparison.revenueDeltaPct !== null
                      ? ` (${report.comparison.revenueDeltaPct > 0 ? '+' : ''}${report.comparison.revenueDeltaPct.toFixed(1)}%)`
                      : ''}
                  </span>
                </div>
                <p className="text-xs text-ink-secondary">
                  Previous period:{' '}
                  <span className="font-mono tabular-nums">
                    {formatCurrency(report.comparison.previousTotals.revenuePaisa, cur)}
                  </span>{' '}
                  across {report.comparison.previousTotals.transactionCount}{' '}
                  {report.comparison.previousTotals.transactionCount === 1
                    ? 'transaction'
                    : 'transactions'}
                  .
                </p>
              </div>
            ) : (
              <p className="mt-2 text-sm text-ink-secondary">{report.comparisonUnavailableReason}</p>
            )}
          </div>

          <div>
            <h3 className="text-sm font-semibold text-ink">Highest-selling items</h3>
            {report.highestByRevenue ? (
              <dl className="mt-2.5 space-y-2 text-sm">
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="text-xs text-ink-muted">By revenue</dt>
                  <dd className="text-right font-medium text-ink">
                    {report.highestByRevenue.displayName}{' '}
                    <span className="font-mono text-xs tabular-nums text-ink-secondary">
                      ({formatCurrency(report.highestByRevenue.revenuePaisa, cur)})
                    </span>
                  </dd>
                </div>
                {report.highestByQuantity && (
                  <div className="flex items-baseline justify-between gap-3">
                    <dt className="text-xs text-ink-muted">By quantity</dt>
                    <dd className="text-right font-medium text-ink">
                      {report.highestByQuantity.displayName}{' '}
                      <span className="font-mono text-xs tabular-nums text-ink-secondary">
                        ({formatQuantity(report.highestByQuantity.quantity)} units)
                      </span>
                    </dd>
                  </div>
                )}
              </dl>
            ) : (
              <p className="mt-2 text-sm text-ink-secondary">No items sold during this period.</p>
            )}
          </div>
        </div>

        <section className="print-avoid-break ui-divider-b py-6">
          <h3 className="text-sm font-semibold text-ink">Performance observations</h3>
          <ul className="mt-2.5 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-ink-secondary">
            {report.observations.map((obs, idx) => (
              <li key={idx}>{obs}</li>
            ))}
          </ul>
        </section>

        {report.totals.transactionCount === 0 ? (
          <div className="pt-4">
            <EmptyState
              compact
              title="No recorded sales for this period"
              description="Select another date or record a new sale to populate this report."
              actionLabel={sales.length === 0 ? 'Record first sale' : undefined}
              onAction={sales.length === 0 ? onNavigateAddSale : undefined}
            />
          </div>
        ) : (
          <div className="space-y-8 pt-6">
            <section>
              <div className="mb-3">
                <h3 className="text-sm font-semibold text-ink">Item-wise sales breakdown</h3>
                <p className="text-xs text-ink-muted">
                  Grouped by normalized item name and ordered by recorded sales revenue.
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-y border-line bg-subtle text-xs font-medium text-ink-secondary">
                    <tr>
                      <th className="px-4 py-2.5">Item Name</th>
                      <th className="px-3 py-2.5 text-right">Sales</th>
                      <th className="px-3 py-2.5 text-right">Quantity</th>
                      <th className="px-3 py-2.5 text-right">Avg. Unit Price</th>
                      <th className="px-3 py-2.5 text-right">Recorded Sales</th>
                      <th className="px-4 py-2.5 text-right">Share</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {report.itemBreakdown.map((item) => (
                      <tr key={item.normalizedName}>
                        <td className="px-4 py-2.5 font-medium">{item.displayName}</td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                          {item.transactionCount}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                          {formatQuantity(item.quantity)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                          {formatCurrency(item.averageUnitPricePaisa, cur)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono font-semibold tabular-nums">
                          {formatCurrency(item.revenuePaisa, cur)}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums text-ink-secondary">
                          {item.revenueSharePct.toFixed(1)}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="border-t-2 border-line-strong font-semibold">
                    <tr>
                      <td className="px-4 py-2.5">Total</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                        {report.totals.transactionCount}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                        {formatQuantity(report.totals.quantity)}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-ink-muted">
                        —
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                        {formatCurrency(report.totals.revenuePaisa, cur)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums">100.0%</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </section>

            {report.startDate !== report.endDate && report.dailyBreakdown.length > 0 && (
              <section>
                <div className="mb-3">
                  <h3 className="text-sm font-semibold text-ink">Daily breakdown</h3>
                  <p className="text-xs text-ink-muted">
                    Active dates with at least one recorded transaction during this period.
                  </p>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-y border-line bg-subtle text-xs font-medium text-ink-secondary">
                      <tr>
                        <th className="px-4 py-2.5">Date</th>
                        <th className="px-3 py-2.5 text-right">Transactions</th>
                        <th className="px-3 py-2.5 text-right">Items Sold</th>
                        <th className="px-3 py-2.5 text-right">Avg. Transaction</th>
                        <th className="px-4 py-2.5 text-right">Recorded Sales</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {report.dailyBreakdown.map((day) => (
                        <tr key={day.date}>
                          <td className="px-4 py-2.5 font-mono tabular-nums">
                            {formatDisplayDate(day.date, df)}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                            {day.transactionCount}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                            {formatQuantity(day.quantity)}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                            {formatCurrency(day.averageTransactionPaisa, cur)}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono font-semibold tabular-nums">
                            {formatCurrency(day.revenuePaisa, cur)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            {showTransactions && (
              <section>
                <div className="mb-3">
                  <h3 className="text-sm font-semibold text-ink">
                    Individual transactions ({report.transactions.length})
                  </h3>
                  <p className="text-xs text-ink-muted">
                    Complete line-item ledger backing the figures above.
                  </p>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-y border-line bg-subtle text-xs font-medium text-ink-secondary">
                      <tr>
                        <th className="px-4 py-2.5">Date</th>
                        <th className="px-3 py-2.5">Transaction ID</th>
                        <th className="px-3 py-2.5">Item Name</th>
                        <th className="px-3 py-2.5 text-right">Quantity</th>
                        <th className="px-3 py-2.5 text-right">Price</th>
                        <th className="px-4 py-2.5 text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {report.transactions.map((txn) => (
                        <tr key={txn.id}>
                          <td className="px-4 py-2 font-mono text-xs tabular-nums whitespace-nowrap">
                            {formatDisplayDate(txn.date, df)}
                          </td>
                          <td className="px-3 py-2 font-mono text-xs text-ink-secondary">
                            {txn.id}
                          </td>
                          <td className="px-3 py-2 font-medium">{txn.itemName}</td>
                          <td className="px-3 py-2 text-right font-mono tabular-nums">
                            {formatQuantity(txn.quantity)}
                          </td>
                          <td className="px-3 py-2 text-right font-mono tabular-nums">
                            {formatCurrency(txn.unitPricePaisa, cur)}
                          </td>
                          <td className="px-4 py-2 text-right font-mono font-semibold tabular-nums">
                            {formatCurrency(txn.totalPaisa, cur)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}
          </div>
        )}
      </article>
    </div>
  );
}

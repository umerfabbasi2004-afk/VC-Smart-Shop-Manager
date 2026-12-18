import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight } from 'lucide-react';
import {
  aggregateByItem,
  buildAnalyticsBundle,
  filterSalesByRange,
  getDashboardMetrics,
} from '../core/calculations';
import {
  formatDisplayDate,
  formatFullMonthLabel,
  formatShortChartDate,
} from '../core/dates';
import {
  calculatePercentChange,
  formatCompactCurrency,
  formatCurrency,
  formatQuantity,
} from '../core/money';
import { getThemeMeta } from '../core/themes';
import type {
  BusinessNote,
  ISODateString,
  NavSection,
  SaleRecord,
  ShopSettings,
} from '../core/types';
import { EmptyState } from '../components/ui/EmptyState';

interface DashboardViewProps {
  sales: readonly SaleRecord[];
  notes: readonly BusinessNote[];
  settings: ShopSettings;
  todayIso: ISODateString;
  onNavigate: (section: NavSection) => void;
  onInspectSale: (sale: SaleRecord) => void;
  onOpenDailyReport: (dateIso: ISODateString) => void;
}

const PRIORITY_RANK: Record<string, number> = {
  High: 0,
  Medium: 1,
  Low: 2,
};

export function DashboardView({
  sales,
  notes,
  settings,
  todayIso,
  onNavigate,
  onInspectSale,
  onOpenDailyReport,
}: DashboardViewProps) {
  const [topItemsScope, setTopItemsScope] = useState<'month' | 'all'>('month');
  const cur = settings.currencyDisplay;
  const df = settings.dateFormat;
  const { chart } = getThemeMeta(settings.theme);

  const metrics = useMemo(() => getDashboardMetrics(sales, todayIso), [sales, todayIso]);

  const monthAnalytics = useMemo(() => {
    const monthSales = filterSalesByRange(
      sales,
      metrics.currentMonthRange.start,
      metrics.currentMonthRange.end,
    );
    return buildAnalyticsBundle(
      monthSales,
      metrics.currentMonthRange.start,
      todayIso,
      todayIso,
    );
  }, [sales, metrics.currentMonthRange.start, metrics.currentMonthRange.end, todayIso]);

  const recentSales = useMemo(() => {
    return [...sales]
      .sort((a, b) => {
        if (a.date !== b.date) return a.date > b.date ? -1 : 1;
        return a.createdAt > b.createdAt ? -1 : 1;
      })
      .slice(0, 8);
  }, [sales]);

  const todayTopItem = useMemo(() => {
    const todayOnly = filterSalesByRange(sales, todayIso, todayIso);
    return aggregateByItem(todayOnly)[0] ?? null;
  }, [sales, todayIso]);

  const bestSellingItems = useMemo(() => {
    const scopeSales =
      topItemsScope === 'month'
        ? filterSalesByRange(sales, metrics.currentMonthRange.start, metrics.currentMonthRange.end)
        : sales;
    return aggregateByItem(scopeSales).slice(0, 5);
  }, [sales, topItemsScope, metrics.currentMonthRange]);

  const importantNotes = useMemo(() => {
    return [...notes]
      .sort((a, b) => {
        const pa = a.priority ? (PRIORITY_RANK[a.priority] ?? 3) : 3;
        const pb = b.priority ? (PRIORITY_RANK[b.priority] ?? 3) : 3;
        if (pa !== pb) return pa - pb;
        if (a.date !== b.date) return a.date > b.date ? -1 : 1;
        return a.updatedAt > b.updatedAt ? -1 : 1;
      })
      .slice(0, 4);
  }, [notes]);

  const vsYesterdayPct =
    metrics.yesterday.transactionCount > 0
      ? calculatePercentChange(metrics.today.revenuePaisa, metrics.yesterday.revenuePaisa)
      : null;

  const vsPrevMonthPct =
    metrics.previousMonth.transactionCount > 0
      ? calculatePercentChange(metrics.currentMonth.revenuePaisa, metrics.previousMonth.revenuePaisa)
      : null;

  const currentMonthLabel = formatFullMonthLabel(todayIso.slice(0, 7));
  const weekSpanLabel = `${formatShortChartDate(metrics.last7DaysRange.start)} – ${formatShortChartDate(
    metrics.last7DaysRange.end,
  )}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
        <span>
          {settings.shopName} · {settings.timezone}
        </span>
        <span>All amounts show recorded sales revenue (profit is not calculated).</span>
      </div>

      {/* Primary 6-card KPI strip */}
      <section
        aria-label="Key sales metrics"
        className="ui-card grid grid-cols-1 divide-y divide-line overflow-hidden sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-3"
      >
        {/* 1. Today's Sales (focal anchor) */}
        <div className="p-5 sm:border-r sm:border-b sm:border-line">
          <p className="text-xs font-medium text-ink-secondary">Today&apos;s Sales</p>
          <p className="mt-2 font-mono text-2xl font-semibold tracking-tight tabular-nums text-accent-ink sm:text-[1.75rem]">
            {formatCurrency(metrics.today.revenuePaisa, cur)}
          </p>
          <p className="mt-1.5 text-xs text-ink-muted">
            {vsYesterdayPct !== null
              ? `${vsYesterdayPct > 0 ? '+' : ''}${vsYesterdayPct.toFixed(1)}% vs yesterday (${formatCurrency(
                  metrics.yesterday.revenuePaisa,
                  cur,
                )})`
              : `${formatDisplayDate(todayIso, df)} · Recorded sales`}
          </p>
        </div>

        {/* 2. Today's Items Sold */}
        <div className="p-5 sm:border-b sm:border-line lg:border-r">
          <p className="text-xs font-medium text-ink-secondary">Today&apos;s Items Sold</p>
          <p className="mt-2 font-mono text-2xl font-semibold tracking-tight tabular-nums text-ink">
            {formatQuantity(metrics.today.quantity)}
          </p>
          <p className="mt-1.5 text-xs text-ink-muted">
            {metrics.todayDistinctItems} distinct{' '}
            {metrics.todayDistinctItems === 1 ? 'item' : 'items'} today
          </p>
        </div>

        {/* 3. Today's Transactions */}
        <div className="p-5 sm:border-r sm:border-b sm:border-line lg:border-r-0">
          <p className="text-xs font-medium text-ink-secondary">Today&apos;s Transactions</p>
          <p className="mt-2 font-mono text-2xl font-semibold tracking-tight tabular-nums text-ink">
            {metrics.today.transactionCount}
          </p>
          <p className="mt-1.5 font-mono text-xs tabular-nums text-ink-muted">
            {metrics.today.transactionCount > 0
              ? `Avg. ${formatCurrency(metrics.today.averageTransactionPaisa, cur)}`
              : 'No sales entered today'}
          </p>
        </div>

        {/* 4. This Week's Sales */}
        <div className="p-5 sm:border-b sm:border-line lg:border-r lg:border-b-0">
          <p className="text-xs font-medium text-ink-secondary">This Week&apos;s Sales</p>
          <p className="mt-2 font-mono text-2xl font-semibold tracking-tight tabular-nums text-ink">
            {formatCurrency(metrics.last7Days.revenuePaisa, cur)}
          </p>
          <p className="mt-1.5 text-xs text-ink-muted">
            Last 7 days ({weekSpanLabel}) · {metrics.last7Days.transactionCount}{' '}
            {metrics.last7Days.transactionCount === 1 ? 'sale' : 'sales'}
          </p>
        </div>

        {/* 5. This Month's Sales */}
        <div className="p-5 sm:border-r sm:border-line">
          <p className="text-xs font-medium text-ink-secondary">This Month&apos;s Sales</p>
          <p className="mt-2 font-mono text-2xl font-semibold tracking-tight tabular-nums text-ink">
            {formatCurrency(metrics.currentMonth.revenuePaisa, cur)}
          </p>
          <p className="mt-1.5 text-xs text-ink-muted">
            {vsPrevMonthPct !== null
              ? `${currentMonthLabel} · ${vsPrevMonthPct > 0 ? '+' : ''}${vsPrevMonthPct.toFixed(
                  1,
                )}% vs prev. month`
              : `${currentMonthLabel} · ${metrics.currentMonth.transactionCount} ${
                  metrics.currentMonth.transactionCount === 1 ? 'sale' : 'sales'
                }`}
          </p>
        </div>

        {/* 6. Total Recorded Sales */}
        <div className="p-5">
          <p className="text-xs font-medium text-ink-secondary">Total Recorded Sales</p>
          <p className="mt-2 font-mono text-2xl font-semibold tracking-tight tabular-nums text-ink">
            {formatCurrency(metrics.allTime.revenuePaisa, cur)}
          </p>
          <p className="mt-1.5 font-mono text-xs tabular-nums text-ink-muted">
            All time · {metrics.allTime.transactionCount}{' '}
            {metrics.allTime.transactionCount === 1 ? 'transaction' : 'transactions'}
          </p>
        </div>
      </section>

      {sales.length === 0 ? (
        <section className="ui-card">
          <EmptyState
            title="Start recording your shop sales"
            description="Your local database is currently empty. Add your first sale to populate daily, weekly, and monthly totals, best-selling items, charts, and printable reports. Nothing is invented or pre-filled."
            actionLabel="Record first sale"
            onAction={() => onNavigate('add-sale')}
          />
        </section>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="min-w-0 space-y-6 lg:col-span-8">
            <section className="ui-card p-5 sm:p-6">
              <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold text-ink">Monthly sales overview</h2>
                  <p className="mt-0.5 text-xs text-ink-muted">
                    Daily recorded sales for {currentMonthLabel}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('analytics')}
                  className="inline-flex items-center gap-1 text-xs font-medium text-accent-ink hover:underline"
                >
                  <span>Full analytics</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>

              {metrics.currentMonth.transactionCount === 0 ? (
                <EmptyState
                  compact
                  title={`No sales recorded in ${currentMonthLabel}`}
                  description="Your earlier historical records are saved. Switch to Analytics or Sales History to review previous months."
                  actionLabel="Open analytics"
                  onAction={() => onNavigate('analytics')}
                />
              ) : (
                <div className="h-[240px] w-full min-w-0">
                  <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                    <BarChart
                      data={monthAnalytics.dailySales}
                      margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={chart.grid} />
                      <XAxis
                        dataKey="label"
                        tick={{ fill: chart.tick, fontSize: 11 }}
                        axisLine={{ stroke: chart.grid }}
                        tickLine={false}
                        minTickGap={20}
                      />
                      <YAxis
                        tick={{ fill: chart.tick, fontSize: 11 }}
                        axisLine={false}
                        tickLine={false}
                        width={68}
                        tickFormatter={(val: number) => formatCompactCurrency(val, cur)}
                      />
                      <Tooltip
                        cursor={{ fill: chart.cursor }}
                        content={({ active, payload }) => {
                          if (!active || !payload || payload.length === 0) return null;
                          const pt = payload[0].payload as {
                            date: ISODateString;
                            revenuePaisa: string;
                            transactions: number;
                            quantity: number;
                          };
                          return (
                            <div className="ui-popover px-3 py-2 text-xs text-ink">
                              <p className="font-mono font-medium">
                                {formatDisplayDate(pt.date, df)}
                              </p>
                              <p className="mt-1 font-mono text-sm font-semibold tabular-nums text-accent-ink">
                                {formatCurrency(BigInt(pt.revenuePaisa), cur)}
                              </p>
                              <p className="mt-0.5 text-ink-muted">
                                {pt.transactions} {pt.transactions === 1 ? 'sale' : 'sales'} ·{' '}
                                {formatQuantity(pt.quantity)} units
                              </p>
                            </div>
                          );
                        }}
                      />
                      <Bar
                        dataKey="revenuePkr"
                        fill={chart.primary}
                        radius={chart.barRadius}
                        maxBarSize={36}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </section>

            {/* Recent transactions */}
            <section className="ui-card overflow-hidden">
              <div className="ui-divider-b flex items-center justify-between gap-2 px-5 py-4 sm:px-6">
                <h2 className="text-base font-semibold text-ink">Recent transactions</h2>
                <button
                  type="button"
                  onClick={() => onNavigate('history')}
                  className="inline-flex items-center gap-1 text-xs font-medium text-accent-ink hover:underline"
                >
                  <span>View all</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-line bg-subtle text-xs font-medium text-ink-secondary">
                    <tr>
                      <th className="px-5 py-2.5 sm:px-6">Date</th>
                      <th className="px-3 py-2.5">Item</th>
                      <th className="px-3 py-2.5 text-right">Qty</th>
                      <th className="px-3 py-2.5 text-right">Price</th>
                      <th className="px-5 py-2.5 text-right sm:px-6">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {recentSales.map((sale) => (
                      <tr
                        key={sale.id}
                        onClick={() => onInspectSale(sale)}
                        className="cursor-pointer transition-colors hover:bg-hover/60"
                      >
                        <td className="px-5 py-2.5 font-mono text-xs tabular-nums whitespace-nowrap text-ink-secondary sm:px-6">
                          {formatDisplayDate(sale.date, df)}
                        </td>
                        <td className="max-w-[220px] truncate px-3 py-2.5 font-medium text-ink">
                          {sale.itemName}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                          {formatQuantity(sale.quantity)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums whitespace-nowrap text-ink-secondary">
                          {formatCurrency(sale.unitPricePaisa, cur)}
                        </td>
                        <td className="px-5 py-2.5 text-right font-mono font-semibold tabular-nums whitespace-nowrap sm:px-6">
                          {formatCurrency(sale.totalPaisa, cur)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>

          <div className="min-w-0 space-y-6 lg:col-span-4">
            {/* Daily performance summary */}
            <section className="ui-card p-5 sm:p-6">
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="text-base font-semibold text-ink">Daily performance</h2>
                <button
                  type="button"
                  onClick={() => onOpenDailyReport(todayIso)}
                  className="text-xs font-medium text-accent-ink hover:underline"
                >
                  Open report
                </button>
              </div>
              <dl className="mt-4 divide-y divide-line text-sm">
                <div className="flex items-baseline justify-between gap-3 py-2.5">
                  <dt className="text-xs text-ink-muted">Date</dt>
                  <dd className="font-mono text-xs tabular-nums">
                    {formatDisplayDate(todayIso, df)}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-3 py-2.5">
                  <dt className="text-xs text-ink-muted">Average sale</dt>
                  <dd className="font-mono text-xs font-medium tabular-nums">
                    {metrics.today.transactionCount > 0
                      ? formatCurrency(metrics.today.averageTransactionPaisa, cur)
                      : '—'}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-3 py-2.5">
                  <dt className="text-xs text-ink-muted">Yesterday</dt>
                  <dd className="font-mono text-xs tabular-nums">
                    {metrics.yesterday.transactionCount > 0
                      ? formatCurrency(metrics.yesterday.revenuePaisa, cur)
                      : 'No records'}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-3 py-2.5">
                  <dt className="text-xs text-ink-muted">Top item today</dt>
                  <dd className="truncate text-right text-xs font-medium">
                    {todayTopItem ? todayTopItem.displayName : '—'}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-3 py-2.5">
                  <dt className="text-xs text-ink-muted">
                    Year-to-date ({todayIso.slice(0, 4)})
                  </dt>
                  <dd className="font-mono text-xs font-medium tabular-nums">
                    {formatCurrency(metrics.currentYear.revenuePaisa, cur)}
                  </dd>
                </div>
              </dl>
            </section>

            {/* Best-selling items */}
            <section className="ui-card p-5 sm:p-6">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-ink">Best-selling items</h2>
                <div className="ui-segmented p-0.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setTopItemsScope('month')}
                    className={`ui-segmented-btn px-2 py-1 ${
                      topItemsScope === 'month' ? 'ui-segmented-btn-active' : 'text-ink-muted'
                    }`}
                  >
                    Month
                  </button>
                  <button
                    type="button"
                    onClick={() => setTopItemsScope('all')}
                    className={`ui-segmented-btn px-2 py-1 ${
                      topItemsScope === 'all' ? 'ui-segmented-btn-active' : 'text-ink-muted'
                    }`}
                  >
                    All time
                  </button>
                </div>
              </div>

              {bestSellingItems.length === 0 ? (
                <p className="mt-4 py-4 text-center text-xs text-ink-muted">
                  No sales in this period yet.
                </p>
              ) : (
                <ul className="mt-4 space-y-3.5">
                  {bestSellingItems.map((item) => {
                    const maxRev = bestSellingItems[0].revenuePaisa;
                    const barPct =
                      maxRev > 0n
                        ? Math.max(4, Math.min(100, Number((item.revenuePaisa * 100n) / maxRev)))
                        : 0;
                    return (
                      <li key={item.normalizedName}>
                        <div className="flex items-baseline justify-between gap-2 text-sm">
                          <span className="truncate font-medium text-ink">{item.displayName}</span>
                          <span className="shrink-0 font-mono text-xs font-semibold tabular-nums">
                            {formatCurrency(item.revenuePaisa, cur)}
                          </span>
                        </div>
                        <div className="mt-1 flex items-center justify-between gap-2 text-xs text-ink-muted">
                          <span className="font-mono tabular-nums">
                            {formatQuantity(item.quantity)} units · {item.transactionCount}{' '}
                            {item.transactionCount === 1 ? 'sale' : 'sales'}
                          </span>
                          <span className="font-mono tabular-nums">
                            {item.revenueSharePct.toFixed(1)}%
                          </span>
                        </div>
                        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-[var(--t-radius-tab)] bg-bartrack">
                          <div
                            className="h-full rounded-[var(--t-radius-tab)] bg-accent"
                            style={{ width: `${barPct}%` }}
                          />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            {/* Important business notes */}
            <section className="ui-card p-5 sm:p-6">
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="text-base font-semibold text-ink">Business notes</h2>
                <button
                  type="button"
                  onClick={() => onNavigate('notes')}
                  className="text-xs font-medium text-accent-ink hover:underline"
                >
                  Open journal
                </button>
              </div>

              {importantNotes.length === 0 ? (
                <p className="mt-4 py-4 text-center text-xs text-ink-muted">
                  No notes yet. Keep reminders, observations, and future plans in Business Notes.
                </p>
              ) : (
                <ul className="mt-3 divide-y divide-line">
                  {importantNotes.map((note) => (
                    <li key={note.id} className="py-3">
                      <p className="text-sm font-medium text-ink">{note.title}</p>
                      <p className="mt-0.5 text-xs text-ink-muted">
                        {formatDisplayDate(note.date, df)} · {note.category}
                        {note.priority && (
                          <>
                            {' · '}
                            <span
                              className={
                                note.priority === 'High'
                                  ? 'font-medium text-danger-ink'
                                  : note.priority === 'Medium'
                                    ? 'font-medium text-warn-ink'
                                    : ''
                              }
                            >
                              {note.priority} priority
                            </span>
                          </>
                        )}
                      </p>
                      {note.description && (
                        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-ink-secondary">
                          {note.description}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>
      )}
    </div>
  );
}

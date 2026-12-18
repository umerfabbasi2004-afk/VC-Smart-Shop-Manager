import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { buildAnalyticsBundle, filterSalesByRange } from '../core/calculations';
import {
  addDays,
  formatDisplayDate,
  getQuickDateRange,
  isValidISODate,
} from '../core/dates';
import {
  formatCompactCurrency,
  formatCurrency,
  formatQuantity,
} from '../core/money';
import { getThemeMeta } from '../core/themes';
import type {
  ISODateString,
  QuickDatePreset,
  SaleRecord,
  ShopSettings,
} from '../core/types';
import { DateInput } from '../components/ui/DateInput';
import { EmptyState } from '../components/ui/EmptyState';

const RANGE_PRESETS: ReadonlyArray<{ id: QuickDatePreset; label: string }> = [
  { id: 'last-7', label: 'Last 7 days' },
  { id: 'last-30', label: 'Last 30 days' },
  { id: 'this-month', label: 'This month' },
  { id: 'prev-month', label: 'Previous month' },
  { id: 'this-year', label: 'This year' },
  { id: 'all', label: 'All time' },
  { id: 'custom', label: 'Custom' },
];

interface AnalyticsViewProps {
  sales: readonly SaleRecord[];
  settings: ShopSettings;
  todayIso: ISODateString;
  onNavigateAddSale: () => void;
}

interface ChartCardProps {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  className?: string;
}

function ChartCard({ title, subtitle, children, className = '' }: ChartCardProps) {
  return (
    <section className={`ui-card min-w-0 p-5 sm:p-6 ${className}`}>
      <div className="mb-4">
        <h2 className="text-base font-semibold text-ink">{title}</h2>
        <p className="mt-0.5 text-xs text-ink-muted">{subtitle}</p>
      </div>
      {children}
    </section>
  );
}

export function AnalyticsView({
  sales,
  settings,
  todayIso,
  onNavigateAddSale,
}: AnalyticsViewProps) {
  const [preset, setPreset] = useState<QuickDatePreset>('last-30');
  const [customStart, setCustomStart] = useState<string>(addDays(todayIso, -29));
  const [customEnd, setCustomEnd] = useState<string>(todayIso);

  const cur = settings.currencyDisplay;
  const df = settings.dateFormat;
  const { chart } = getThemeMeta(settings.theme);

  const activeRange = useMemo<{ start: ISODateString | null; end: ISODateString | null }>(() => {
    if (preset === 'custom') {
      const s = isValidISODate(customStart) ? customStart : null;
      const e = isValidISODate(customEnd) ? customEnd : null;
      if (s && e && s > e) return { start: e, end: s };
      return { start: s, end: e };
    }
    return getQuickDateRange(preset, todayIso);
  }, [preset, customStart, customEnd, todayIso]);

  const filteredSales = useMemo(
    () => filterSalesByRange(sales, activeRange.start, activeRange.end),
    [sales, activeRange],
  );

  const bundle = useMemo(
    () => buildAnalyticsBundle(filteredSales, activeRange.start, activeRange.end, todayIso),
    [filteredSales, activeRange, todayIso],
  );

  if (sales.length === 0) {
    return (
      <div className="ui-card">
        <EmptyState
          title="No analytics data yet"
          description="Charts are generated directly from your saved transactions. Record your first sale to inspect daily, weekly, and monthly trends along with item-wise sales comparisons."
          actionLabel="Record first sale"
          onAction={onNavigateAddSale}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <section className="ui-card p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            className="flex flex-wrap items-center gap-1.5"
            role="group"
            aria-label="Analytics date range"
          >
            {RANGE_PRESETS.map((p) => {
              const active = preset === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setPreset(p.id)}
                  className={`ui-filter-btn min-h-[34px] px-3 py-1.5 text-xs ${
                    active ? 'ui-filter-btn-active' : ''
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
          </div>
          <p className="text-xs text-ink-muted">
            Derived from stored sales records (revenue, not profit).
          </p>
        </div>

        {preset === 'custom' && (
          <div className="ui-divider-t mt-3 grid max-w-lg grid-cols-1 gap-3 pt-3 sm:grid-cols-2">
            <div>
              <label htmlFor="an-from" className="mb-1 block text-xs font-medium text-ink-muted">
                From date
              </label>
              <DateInput
                id="an-from"
                value={customStart}
                onChange={setCustomStart}
                dateFormat={df}
              />
            </div>
            <div>
              <label htmlFor="an-to" className="mb-1 block text-xs font-medium text-ink-muted">
                To date
              </label>
              <DateInput id="an-to" value={customEnd} onChange={setCustomEnd} dateFormat={df} />
            </div>
          </div>
        )}
      </section>

      <dl className="ui-card grid grid-cols-2 overflow-hidden sm:grid-cols-4">
        <div className="border-r border-b border-line p-4 sm:border-b-0 sm:p-5">
          <dt className="text-xs font-medium text-ink-muted">Recorded sales</dt>
          <dd className="mt-1 font-mono text-xl font-semibold tabular-nums text-accent-ink">
            {formatCurrency(bundle.totals.revenuePaisa, cur)}
          </dd>
        </div>
        <div className="border-b border-line p-4 sm:border-r sm:border-b-0 sm:p-5">
          <dt className="text-xs font-medium text-ink-muted">Transactions</dt>
          <dd className="mt-1 font-mono text-xl font-semibold tabular-nums">
            {bundle.totals.transactionCount}
          </dd>
        </div>
        <div className="border-r border-line p-4 sm:p-5">
          <dt className="text-xs font-medium text-ink-muted">Quantity sold</dt>
          <dd className="mt-1 font-mono text-xl font-semibold tabular-nums">
            {formatQuantity(bundle.totals.quantity)}
          </dd>
        </div>
        <div className="p-4 sm:p-5">
          <dt className="text-xs font-medium text-ink-muted">Avg. transaction</dt>
          <dd className="mt-1 font-mono text-xl font-semibold tabular-nums">
            {formatCurrency(bundle.totals.averageTransactionPaisa, cur)}
          </dd>
        </div>
      </dl>

      {filteredSales.length === 0 ? (
        <div className="ui-card">
          <EmptyState
            compact
            title="No sales in the selected range"
            description="Try expanding the date range or viewing all time to inspect your recorded business activity."
            actionLabel="Show all time"
            onAction={() => setPreset('all')}
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* 1. Daily sales */}
          <ChartCard
            title="Daily sales"
            subtitle="Recorded sales revenue per calendar day"
            className="lg:col-span-2"
          >
            <div className="h-[270px] w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <BarChart data={bundle.dailySales} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={chart.grid} />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: chart.tick, fontSize: 11 }}
                    axisLine={{ stroke: chart.grid }}
                    tickLine={false}
                    minTickGap={22}
                  />
                  <YAxis
                    tick={{ fill: chart.tick, fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    width={72}
                    tickFormatter={(v: number) => formatCompactCurrency(v, cur)}
                  />
                  <Tooltip
                    cursor={{ fill: chart.cursor }}
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const pt = payload[0].payload as (typeof bundle.dailySales)[number];
                      return (
                        <div className="ui-popover px-3 py-2 text-xs text-ink">
                          <p className="font-mono font-medium">{formatDisplayDate(pt.date, df)}</p>
                          <p className="mt-1 font-mono text-sm font-semibold text-accent-ink">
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
                  <Bar dataKey="revenuePkr" fill={chart.primary} radius={chart.barRadius} maxBarSize={38} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </ChartCard>

          {/* 2. Weekly sales trend */}
          <ChartCard
            title="Weekly sales trend"
            subtitle="Totals grouped by Monday–Sunday calendar week"
          >
            <div className="h-[250px] w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <LineChart data={bundle.weeklySales} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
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
                    width={70}
                    tickFormatter={(v: number) => formatCompactCurrency(v, cur)}
                  />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const pt = payload[0].payload as (typeof bundle.weeklySales)[number];
                      return (
                        <div className="ui-popover px-3 py-2 text-xs text-ink">
                          <p className="font-mono font-medium">
                            {formatDisplayDate(pt.weekStart, df)} –{' '}
                            {formatDisplayDate(pt.weekEnd, df)}
                          </p>
                          <p className="mt-1 font-mono text-sm font-semibold text-accent-ink">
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
                  <Line
                    type="monotone"
                    dataKey="revenuePkr"
                    stroke={chart.primary}
                    strokeWidth={2}
                    dot={{ r: 3, fill: chart.primary }}
                    activeDot={{ r: 5 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </ChartCard>

          {/* 3. Monthly sales trend */}
          <ChartCard
            title="Monthly sales trend"
            subtitle="Recorded sales revenue across calendar months"
          >
            <div className="h-[250px] w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <AreaChart data={bundle.monthlySales} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={chart.grid} />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: chart.tick, fontSize: 11 }}
                    axisLine={{ stroke: chart.grid }}
                    tickLine={false}
                    minTickGap={16}
                  />
                  <YAxis
                    tick={{ fill: chart.tick, fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    width={70}
                    tickFormatter={(v: number) => formatCompactCurrency(v, cur)}
                  />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const pt = payload[0].payload as (typeof bundle.monthlySales)[number];
                      return (
                        <div className="ui-popover px-3 py-2 text-xs text-ink">
                          <p className="font-medium">{pt.label}</p>
                          <p className="mt-1 font-mono text-sm font-semibold text-accent-ink">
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
                  <Area
                    type="monotone"
                    dataKey="revenuePkr"
                    stroke={chart.secondary}
                    fill={chart.secondary}
                    fillOpacity={chart.areaOpacity}
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </ChartCard>

          {/* 4. Item-wise revenue comparison */}
          <ChartCard
            title="Item-wise revenue comparison"
            subtitle={`Showing top ${bundle.topItemsByRevenue.length} of ${bundle.distinctItemCount} distinct items by recorded sales`}
          >
            <div className="h-[280px] w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <BarChart
                  data={bundle.topItemsByRevenue}
                  layout="vertical"
                  margin={{ top: 4, right: 16, left: 4, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke={chart.grid} />
                  <XAxis
                    type="number"
                    tick={{ fill: chart.tick, fontSize: 11 }}
                    axisLine={{ stroke: chart.grid }}
                    tickLine={false}
                    tickFormatter={(v: number) => formatCompactCurrency(v, cur)}
                  />
                  <YAxis
                    type="category"
                    dataKey="shortName"
                    width={116}
                    tick={{ fill: chart.tick, fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: chart.cursor }}
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const pt = payload[0].payload as (typeof bundle.topItemsByRevenue)[number];
                      return (
                        <div className="ui-popover px-3 py-2 text-xs text-ink">
                          <p className="font-medium">{pt.name}</p>
                          <p className="mt-1 font-mono text-sm font-semibold text-accent-ink">
                            {formatCurrency(BigInt(pt.revenuePaisa), cur)}
                          </p>
                          <p className="mt-0.5 text-ink-muted">
                            {pt.sharePct.toFixed(1)}% of sales · {formatQuantity(pt.quantity)} units
                          </p>
                        </div>
                      );
                    }}
                  />
                  <Bar
                    dataKey="revenuePkr"
                    fill={chart.primary}
                    radius={chart.hBarRadius}
                    maxBarSize={22}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </ChartCard>

          {/* 5. Top-selling items */}
          <ChartCard
            title="Top-selling items"
            subtitle={`Top ${bundle.topItemsByQuantity.length} items ranked by units sold`}
          >
            <div className="h-[280px] w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <BarChart
                  data={bundle.topItemsByQuantity}
                  layout="vertical"
                  margin={{ top: 4, right: 16, left: 4, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke={chart.grid} />
                  <XAxis
                    type="number"
                    tick={{ fill: chart.tick, fontSize: 11 }}
                    axisLine={{ stroke: chart.grid }}
                    tickLine={false}
                    tickFormatter={(v: number) => formatQuantity(v)}
                  />
                  <YAxis
                    type="category"
                    dataKey="shortName"
                    width={116}
                    tick={{ fill: chart.tick, fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: chart.cursor }}
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const pt = payload[0].payload as (typeof bundle.topItemsByQuantity)[number];
                      return (
                        <div className="ui-popover px-3 py-2 text-xs text-ink">
                          <p className="font-medium">{pt.name}</p>
                          <p className="mt-1 font-mono text-sm font-semibold text-accent-ink">
                            {formatQuantity(pt.quantity)} units
                          </p>
                          <p className="mt-0.5 text-ink-muted">
                            {pt.transactions} {pt.transactions === 1 ? 'sale' : 'sales'} ·{' '}
                            {formatCurrency(BigInt(pt.revenuePaisa), cur)}
                          </p>
                        </div>
                      );
                    }}
                  />
                  <Bar
                    dataKey="quantity"
                    fill={chart.secondary}
                    radius={chart.hBarRadius}
                    maxBarSize={22}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </ChartCard>

          {/* 6. Quantity sold comparison */}
          <ChartCard
            title="Quantity sold comparison"
            subtitle="Total units sold per day in the selected period"
          >
            <div className="h-[250px] w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <BarChart data={bundle.dailySales} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={chart.grid} />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: chart.tick, fontSize: 11 }}
                    axisLine={{ stroke: chart.grid }}
                    tickLine={false}
                    minTickGap={22}
                  />
                  <YAxis
                    tick={{ fill: chart.tick, fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    width={52}
                    tickFormatter={(v: number) => formatQuantity(v)}
                  />
                  <Tooltip
                    cursor={{ fill: chart.cursor }}
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const pt = payload[0].payload as (typeof bundle.dailySales)[number];
                      return (
                        <div className="ui-popover px-3 py-2 text-xs text-ink">
                          <p className="font-mono font-medium">{formatDisplayDate(pt.date, df)}</p>
                          <p className="mt-1 font-mono text-sm font-semibold tabular-nums">
                            {formatQuantity(pt.quantity)} units
                          </p>
                          <p className="mt-0.5 text-ink-muted">
                            Revenue: {formatCurrency(BigInt(pt.revenuePaisa), cur)}
                          </p>
                        </div>
                      );
                    }}
                  />
                  <Bar
                    dataKey="quantity"
                    fill={chart.tertiary}
                    radius={chart.barRadius}
                    maxBarSize={32}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </ChartCard>

          {/* 7. Transaction activity */}
          <ChartCard
            title="Transaction activity"
            subtitle="Number of recorded sales per day and average ticket value"
          >
            <div className="h-[250px] w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <LineChart data={bundle.dailySales} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={chart.grid} />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: chart.tick, fontSize: 11 }}
                    axisLine={{ stroke: chart.grid }}
                    tickLine={false}
                    minTickGap={22}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fill: chart.tick, fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    width={42}
                  />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const pt = payload[0].payload as (typeof bundle.dailySales)[number];
                      return (
                        <div className="ui-popover px-3 py-2 text-xs text-ink">
                          <p className="font-mono font-medium">{formatDisplayDate(pt.date, df)}</p>
                          <p className="mt-1 font-mono text-sm font-semibold tabular-nums">
                            {pt.transactions}{' '}
                            {pt.transactions === 1 ? 'transaction' : 'transactions'}
                          </p>
                          <p className="mt-0.5 text-ink-muted">
                            Avg. sale:{' '}
                            {pt.transactions > 0
                              ? formatCurrency(BigInt(pt.avgTransactionPaisa), cur)
                              : '—'}
                          </p>
                        </div>
                      );
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="transactions"
                    stroke={chart.secondary}
                    strokeWidth={2}
                    dot={{ r: 2.5, fill: chart.secondary }}
                    activeDot={{ r: 4.5 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </ChartCard>
        </div>
      )}
    </div>
  );
}

import {
  addDays,
  diffDays,
  enumerateDates,
  enumerateMonths,
  formatDisplayDate,
  formatFullMonthLabel,
  formatMonthLabel,
  formatShortChartDate,
  getMonthRange,
  getWeekRangeMonday,
  getWeekStartMonday,
  getYearRange,
  shiftYearMonth,
} from './dates';
import {
  calculatePercentChange,
  calculateSharePercent,
  dividePaisaByMilli,
  dividePaisaRound,
  formatCurrency,
  formatQuantity,
  paisaToPkr,
  safePaisa,
  safeQuantityToMilli,
} from './money';
import type {
  CurrencyDisplayOption,
  DailySummary,
  DashboardMetrics,
  DateFormatOption,
  GeneratedReport,
  ISODateString,
  ItemSuggestion,
  ItemSummary,
  PeriodComparison,
  PeriodTotals,
  ReportMode,
  SaleRecord,
} from './types';

function compareSalesNewestFirst(a: SaleRecord, b: SaleRecord): number {
  if (a.date !== b.date) return a.date > b.date ? -1 : 1;
  if (a.createdAt !== b.createdAt) return a.createdAt > b.createdAt ? -1 : 1;
  return a.id > b.id ? -1 : a.id < b.id ? 1 : 0;
}

export function filterSalesByRange(
  sales: readonly SaleRecord[],
  start?: ISODateString | null,
  end?: ISODateString | null,
): SaleRecord[] {
  if (!start && !end) return [...sales];
  return sales.filter((s) => {
    if (start && s.date < start) return false;
    if (end && s.date > end) return false;
    return true;
  });
}

/**
 * Computes exact totals from stored sales using BigInt paisa and BigInt milli-quantities.
 * Invalid/non-finite numeric values cannot enter any calculation.
 */
export function computePeriodTotals(sales: readonly SaleRecord[]): PeriodTotals {
  let revenuePaisa = 0n;
  let quantityMilli = 0n;
  const transactionCount = sales.length;

  for (const sale of sales) {
    revenuePaisa += safePaisa(sale.totalPaisa);
    quantityMilli += safeQuantityToMilli(sale.quantity);
  }

  return {
    revenuePaisa,
    quantity: Number(quantityMilli) / 1000,
    transactionCount,
    averageTransactionPaisa: dividePaisaRound(revenuePaisa, transactionCount),
  };
}

/**
 * Aggregates sales by normalized item name (case- and whitespace-insensitive)
 * without ever altering original stored transaction item names.
 * Uses the most recently recorded display casing for each item label.
 */
export function aggregateByItem(sales: readonly SaleRecord[]): ItemSummary[] {
  if (sales.length === 0) return [];

  const grandTotalPaisa = sales.reduce((acc, s) => acc + safePaisa(s.totalPaisa), 0n);

  interface Bucket {
    normalizedName: string;
    displayName: string;
    latestSortKey: string;
    lastSoldDate: ISODateString;
    revenuePaisa: bigint;
    quantityMilli: bigint;
    transactionCount: number;
  }

  const map = new Map<string, Bucket>();

  for (const sale of sales) {
    const key = sale.itemNameNormalized || sale.itemName.trim().toLowerCase();
    const rev = safePaisa(sale.totalPaisa);
    const qtyMilli = safeQuantityToMilli(sale.quantity);
    const sortKey = `${sale.date}|${sale.updatedAt || sale.createdAt}`;

    const existing = map.get(key);
    if (!existing) {
      map.set(key, {
        normalizedName: key,
        displayName: sale.itemName,
        latestSortKey: sortKey,
        lastSoldDate: sale.date,
        revenuePaisa: rev,
        quantityMilli: qtyMilli,
        transactionCount: 1,
      });
    } else {
      existing.revenuePaisa += rev;
      existing.quantityMilli += qtyMilli;
      existing.transactionCount += 1;
      if (sortKey >= existing.latestSortKey) {
        existing.latestSortKey = sortKey;
        existing.displayName = sale.itemName;
      }
      if (sale.date > existing.lastSoldDate) {
        existing.lastSoldDate = sale.date;
      }
    }
  }

  return Array.from(map.values())
    .map((b) => ({
      normalizedName: b.normalizedName,
      displayName: b.displayName,
      revenuePaisa: b.revenuePaisa,
      quantity: Number(b.quantityMilli) / 1000,
      transactionCount: b.transactionCount,
      averageUnitPricePaisa: dividePaisaByMilli(b.revenuePaisa, b.quantityMilli),
      revenueSharePct: calculateSharePercent(b.revenuePaisa, grandTotalPaisa),
      lastSoldDate: b.lastSoldDate,
    }))
    .sort((a, b) => {
      if (a.revenuePaisa !== b.revenuePaisa) return a.revenuePaisa > b.revenuePaisa ? -1 : 1;
      if (a.quantity !== b.quantity) return b.quantity - a.quantity;
      return a.displayName.localeCompare(b.displayName);
    });
}

export function sortItemsByQuantity(items: readonly ItemSummary[]): ItemSummary[] {
  return [...items].sort((a, b) => {
    if (a.quantity !== b.quantity) return b.quantity - a.quantity;
    if (a.revenuePaisa !== b.revenuePaisa) return a.revenuePaisa > b.revenuePaisa ? -1 : 1;
    return a.displayName.localeCompare(b.displayName);
  });
}

/**
 * Automatic daily consolidation engine.
 * Always derived fresh from stored sales records; never stored separately.
 */
export function consolidateByDay(sales: readonly SaleRecord[]): DailySummary[] {
  if (sales.length === 0) return [];

  const grouped = new Map<ISODateString, SaleRecord[]>();
  for (const sale of sales) {
    const bucket = grouped.get(sale.date);
    if (bucket) {
      bucket.push(sale);
    } else {
      grouped.set(sale.date, [sale]);
    }
  }

  const summaries: DailySummary[] = [];
  for (const [date, txns] of grouped.entries()) {
    const sortedTxns = [...txns].sort(compareSalesNewestFirst);
    const totals = computePeriodTotals(sortedTxns);
    summaries.push({
      date,
      revenuePaisa: totals.revenuePaisa,
      quantity: totals.quantity,
      transactionCount: totals.transactionCount,
      averageTransactionPaisa: totals.averageTransactionPaisa,
      items: aggregateByItem(sortedTxns),
      transactions: sortedTxns,
    });
  }

  return summaries.sort((a, b) => (a.date > b.date ? -1 : 1));
}

export function getDashboardMetrics(
  sales: readonly SaleRecord[],
  todayIso: ISODateString,
): DashboardMetrics {
  const yesterdayIso = addDays(todayIso, -1);
  const last7Start = addDays(todayIso, -6);
  const currentMonthYM = todayIso.slice(0, 7);
  const currentMonthRange = getMonthRange(currentMonthYM);
  const previousMonthRange = getMonthRange(shiftYearMonth(currentMonthYM, -1));
  const currentYearRange = getYearRange(Number(todayIso.slice(0, 4)));

  const todaySales = filterSalesByRange(sales, todayIso, todayIso);
  const yesterdaySales = filterSalesByRange(sales, yesterdayIso, yesterdayIso);
  const last7Sales = filterSalesByRange(sales, last7Start, todayIso);
  const currentMonthSales = filterSalesByRange(sales, currentMonthRange.start, currentMonthRange.end);
  const previousMonthSales = filterSalesByRange(sales, previousMonthRange.start, previousMonthRange.end);
  const currentYearSales = filterSalesByRange(sales, currentYearRange.start, currentYearRange.end);

  const distinctToday = new Set(todaySales.map((s) => s.itemNameNormalized)).size;

  return {
    today: computePeriodTotals(todaySales),
    todayRange: { start: todayIso, end: todayIso },
    todayDistinctItems: distinctToday,
    yesterday: computePeriodTotals(yesterdaySales),
    yesterdayRange: { start: yesterdayIso, end: yesterdayIso },
    last7Days: computePeriodTotals(last7Sales),
    last7DaysRange: { start: last7Start, end: todayIso },
    currentMonth: computePeriodTotals(currentMonthSales),
    currentMonthRange,
    previousMonth: computePeriodTotals(previousMonthSales),
    previousMonthRange,
    currentYear: computePeriodTotals(currentYearSales),
    currentYearRange,
    allTime: computePeriodTotals(sales),
  };
}

/** Builds an index of previously entered items for fast autocomplete suggestions. */
export function buildItemCatalog(sales: readonly SaleRecord[]): ItemSuggestion[] {
  interface Entry {
    normalizedName: string;
    displayName: string;
    usageCount: number;
    lastUnitPricePaisa: number;
    lastSoldDate: ISODateString;
    latestSortKey: string;
  }

  const map = new Map<string, Entry>();
  for (const sale of sales) {
    const key = sale.itemNameNormalized || sale.itemName.trim().toLowerCase();
    const sortKey = `${sale.date}|${sale.updatedAt || sale.createdAt}`;
    const existing = map.get(key);
    if (!existing) {
      map.set(key, {
        normalizedName: key,
        displayName: sale.itemName,
        usageCount: 1,
        lastUnitPricePaisa: sale.unitPricePaisa,
        lastSoldDate: sale.date,
        latestSortKey: sortKey,
      });
    } else {
      existing.usageCount += 1;
      if (sortKey >= existing.latestSortKey) {
        existing.latestSortKey = sortKey;
        existing.displayName = sale.itemName;
        existing.lastUnitPricePaisa = sale.unitPricePaisa;
        existing.lastSoldDate = sale.date;
      }
    }
  }

  return Array.from(map.values())
    .map(({ latestSortKey: _ignored, ...rest }) => rest)
    .sort((a, b) => {
      if (b.usageCount !== a.usageCount) return b.usageCount - a.usageCount;
      if (a.lastSoldDate !== b.lastSoldDate) return a.lastSoldDate > b.lastSoldDate ? -1 : 1;
      return a.displayName.localeCompare(b.displayName);
    });
}

export function getItemSuggestions(
  catalog: readonly ItemSuggestion[],
  query: string,
  limit = 8,
): ItemSuggestion[] {
  const q = query.trim().replace(/\s+/g, ' ').toLowerCase();
  if (!q) {
    return catalog.slice(0, limit);
  }

  const prefixMatches: ItemSuggestion[] = [];
  const containsMatches: ItemSuggestion[] = [];

  for (const item of catalog) {
    if (item.normalizedName.startsWith(q)) {
      prefixMatches.push(item);
    } else if (item.normalizedName.includes(q)) {
      containsMatches.push(item);
    }
  }

  return [...prefixMatches, ...containsMatches].slice(0, limit);
}

export interface DailyChartPoint {
  date: ISODateString;
  label: string;
  revenuePkr: number;
  revenuePaisa: string;
  quantity: number;
  transactions: number;
  avgTransactionPaisa: string;
  avgTransactionPkr: number;
}

export interface WeeklyChartPoint {
  weekStart: ISODateString;
  weekEnd: ISODateString;
  label: string;
  revenuePkr: number;
  revenuePaisa: string;
  quantity: number;
  transactions: number;
}

export interface MonthlyChartPoint {
  month: string;
  label: string;
  revenuePkr: number;
  revenuePaisa: string;
  quantity: number;
  transactions: number;
}

export interface ItemChartPoint {
  name: string;
  shortName: string;
  revenuePkr: number;
  revenuePaisa: string;
  quantity: number;
  transactions: number;
  sharePct: number;
}

export interface AnalyticsBundle {
  totals: PeriodTotals;
  dailySales: DailyChartPoint[];
  weeklySales: WeeklyChartPoint[];
  monthlySales: MonthlyChartPoint[];
  topItemsByQuantity: ItemChartPoint[];
  topItemsByRevenue: ItemChartPoint[];
  distinctItemCount: number;
}

function truncateLabel(text: string, maxLen = 18): string {
  if (text.length <= maxLen) return text;
  return `${text.slice(0, maxLen - 1)}…`;
}

export function buildAnalyticsBundle(
  filteredSales: readonly SaleRecord[],
  rangeStart: ISODateString | null,
  rangeEnd: ISODateString | null,
  todayIso: ISODateString,
): AnalyticsBundle {
  const totals = computePeriodTotals(filteredSales);
  const byDayMap = new Map<ISODateString, { rev: bigint; qtyMilli: bigint; count: number }>();

  let minDate: ISODateString | null = null;
  let maxDate: ISODateString | null = null;

  for (const s of filteredSales) {
    if (!minDate || s.date < minDate) minDate = s.date;
    if (!maxDate || s.date > maxDate) maxDate = s.date;
    const prev = byDayMap.get(s.date);
    if (!prev) {
      byDayMap.set(s.date, {
        rev: safePaisa(s.totalPaisa),
        qtyMilli: safeQuantityToMilli(s.quantity),
        count: 1,
      });
    } else {
      prev.rev += safePaisa(s.totalPaisa);
      prev.qtyMilli += safeQuantityToMilli(s.quantity);
      prev.count += 1;
    }
  }

  const effectiveStart = rangeStart ?? minDate ?? todayIso;
  const effectiveEnd = rangeEnd ?? maxDate ?? todayIso;

  let dailyDates: ISODateString[];
  if (filteredSales.length === 0) {
    dailyDates = [];
  } else if (diffDays(effectiveStart, effectiveEnd) <= 120) {
    dailyDates = enumerateDates(effectiveStart, effectiveEnd, 121);
  } else {
    // For very long multi-year "all time" ranges, plot every date that actually had sales to keep bars readable.
    dailyDates = Array.from(byDayMap.keys()).sort();
  }

  const dailySales: DailyChartPoint[] = dailyDates.map((date) => {
    const b = byDayMap.get(date);
    const rev = b?.rev ?? 0n;
    const count = b?.count ?? 0;
    const qty = Number(b?.qtyMilli ?? 0n) / 1000;
    const avg = dividePaisaRound(rev, count);
    return {
      date,
      label: formatShortChartDate(date),
      revenuePkr: paisaToPkr(rev),
      revenuePaisa: rev.toString(),
      quantity: qty,
      transactions: count,
      avgTransactionPaisa: avg.toString(),
      avgTransactionPkr: paisaToPkr(avg),
    };
  });

  // Weekly series (Monday-start weeks)
  const weekMap = new Map<ISODateString, { rev: bigint; qtyMilli: bigint; count: number }>();
  for (const s of filteredSales) {
    const ws = getWeekStartMonday(s.date);
    const prev = weekMap.get(ws);
    if (!prev) {
      weekMap.set(ws, {
        rev: safePaisa(s.totalPaisa),
        qtyMilli: safeQuantityToMilli(s.quantity),
        count: 1,
      });
    } else {
      prev.rev += safePaisa(s.totalPaisa);
      prev.qtyMilli += safeQuantityToMilli(s.quantity);
      prev.count += 1;
    }
  }

  let weekStarts: ISODateString[] = [];
  if (filteredSales.length > 0) {
    const firstWeek = getWeekStartMonday(effectiveStart);
    const lastWeek = getWeekStartMonday(effectiveEnd);
    const approxWeeks = Math.floor(diffDays(firstWeek, lastWeek) / 7) + 1;
    if (approxWeeks <= 53) {
      for (let i = 0; i < approxWeeks; i++) {
        weekStarts.push(addDays(firstWeek, i * 7));
      }
    } else {
      weekStarts = Array.from(weekMap.keys()).sort();
    }
  }

  const weeklySales: WeeklyChartPoint[] = weekStarts.map((ws) => {
    const b = weekMap.get(ws);
    const rev = b?.rev ?? 0n;
    const we = addDays(ws, 6);
    return {
      weekStart: ws,
      weekEnd: we,
      label: formatShortChartDate(ws),
      revenuePkr: paisaToPkr(rev),
      revenuePaisa: rev.toString(),
      quantity: Number(b?.qtyMilli ?? 0n) / 1000,
      transactions: b?.count ?? 0,
    };
  });

  // Monthly series
  const monthMap = new Map<string, { rev: bigint; qtyMilli: bigint; count: number }>();
  for (const s of filteredSales) {
    const ym = s.date.slice(0, 7);
    const prev = monthMap.get(ym);
    if (!prev) {
      monthMap.set(ym, {
        rev: safePaisa(s.totalPaisa),
        qtyMilli: safeQuantityToMilli(s.quantity),
        count: 1,
      });
    } else {
      prev.rev += safePaisa(s.totalPaisa);
      prev.qtyMilli += safeQuantityToMilli(s.quantity);
      prev.count += 1;
    }
  }

  let months: string[] = [];
  if (filteredSales.length > 0) {
    const startYM = effectiveStart.slice(0, 7);
    const endYM = effectiveEnd.slice(0, 7);
    const enumerated = enumerateMonths(startYM, endYM, 60);
    months = enumerated.length > 0 ? enumerated : Array.from(monthMap.keys()).sort();
  }

  const monthlySales: MonthlyChartPoint[] = months.map((ym) => {
    const b = monthMap.get(ym);
    const rev = b?.rev ?? 0n;
    return {
      month: ym,
      label: formatMonthLabel(ym),
      revenuePkr: paisaToPkr(rev),
      revenuePaisa: rev.toString(),
      quantity: Number(b?.qtyMilli ?? 0n) / 1000,
      transactions: b?.count ?? 0,
    };
  });

  const itemSummaries = aggregateByItem(filteredSales);
  const topItemsByRevenue: ItemChartPoint[] = itemSummaries.slice(0, 10).map((item) => ({
    name: item.displayName,
    shortName: truncateLabel(item.displayName),
    revenuePkr: paisaToPkr(item.revenuePaisa),
    revenuePaisa: item.revenuePaisa.toString(),
    quantity: item.quantity,
    transactions: item.transactionCount,
    sharePct: item.revenueSharePct,
  }));

  const topItemsByQuantity: ItemChartPoint[] = sortItemsByQuantity(itemSummaries)
    .slice(0, 10)
    .map((item) => ({
      name: item.displayName,
      shortName: truncateLabel(item.displayName),
      revenuePkr: paisaToPkr(item.revenuePaisa),
      revenuePaisa: item.revenuePaisa.toString(),
      quantity: item.quantity,
      transactions: item.transactionCount,
      sharePct: item.revenueSharePct,
    }));

  return {
    totals,
    dailySales,
    weeklySales,
    monthlySales,
    topItemsByQuantity,
    topItemsByRevenue,
    distinctItemCount: itemSummaries.length,
  };
}

export interface ReportParams {
  dailyDate: ISODateString;
  weeklyAnchorDate: ISODateString;
  monthYM: string;
  customStart: ISODateString;
  customEnd: ISODateString;
}

export function generatePeriodReport(
  allSales: readonly SaleRecord[],
  mode: ReportMode,
  params: ReportParams,
  dateFormat: DateFormatOption,
  currencyDisplay: CurrencyDisplayOption,
): GeneratedReport {
  let startDate: ISODateString;
  let endDate: ISODateString;
  let previousStart: ISODateString;
  let previousEnd: ISODateString;
  let title: string;
  let periodLabel: string;
  let basisDescription: string;

  switch (mode) {
    case 'daily': {
      startDate = params.dailyDate;
      endDate = params.dailyDate;
      previousStart = addDays(startDate, -1);
      previousEnd = previousStart;
      title = 'Daily Sales Report';
      periodLabel = formatDisplayDate(startDate, dateFormat);
      basisDescription = `Compared against the previous calendar day (${formatDisplayDate(previousStart, dateFormat)}).`;
      break;
    }
    case 'weekly': {
      const current = getWeekRangeMonday(params.weeklyAnchorDate);
      startDate = current.start;
      endDate = current.end;
      previousStart = addDays(startDate, -7);
      previousEnd = addDays(startDate, -1);
      title = 'Weekly Sales Report';
      periodLabel = `${formatDisplayDate(startDate, dateFormat)} to ${formatDisplayDate(endDate, dateFormat)} (Mon–Sun)`;
      basisDescription = `Compared against the preceding Monday–Sunday week (${formatDisplayDate(previousStart, dateFormat)} to ${formatDisplayDate(previousEnd, dateFormat)}).`;
      break;
    }
    case 'monthly': {
      const current = getMonthRange(params.monthYM);
      const prevYM = shiftYearMonth(params.monthYM, -1);
      const prev = getMonthRange(prevYM);
      startDate = current.start;
      endDate = current.end;
      previousStart = prev.start;
      previousEnd = prev.end;
      title = 'Monthly Sales Report';
      periodLabel = `${formatFullMonthLabel(params.monthYM)} (${formatDisplayDate(startDate, dateFormat)} to ${formatDisplayDate(endDate, dateFormat)})`;
      basisDescription = `Compared against the full previous calendar month (${formatFullMonthLabel(prevYM)}).`;
      break;
    }
    case 'custom':
    default: {
      startDate = params.customStart <= params.customEnd ? params.customStart : params.customEnd;
      endDate = params.customStart <= params.customEnd ? params.customEnd : params.customStart;
      const spanDays = diffDays(startDate, endDate) + 1;
      previousEnd = addDays(startDate, -1);
      previousStart = addDays(previousEnd, -(spanDays - 1));
      title = 'Custom-Period Sales Report';
      periodLabel = `${formatDisplayDate(startDate, dateFormat)} to ${formatDisplayDate(endDate, dateFormat)} (${spanDays} ${spanDays === 1 ? 'day' : 'days'})`;
      basisDescription = `Compared against the immediately preceding ${spanDays}-day period (${formatDisplayDate(previousStart, dateFormat)} to ${formatDisplayDate(previousEnd, dateFormat)}).`;
      break;
    }
  }

  const periodSales = filterSalesByRange(allSales, startDate, endDate).sort(compareSalesNewestFirst);
  const previousSales = filterSalesByRange(allSales, previousStart, previousEnd);

  const totals = computePeriodTotals(periodSales);
  const previousTotals = computePeriodTotals(previousSales);
  const itemBreakdown = aggregateByItem(periodSales);
  const byQty = sortItemsByQuantity(itemBreakdown);
  const highestByRevenue = itemBreakdown[0] ?? null;
  const highestByQuantity = byQty[0] ?? null;
  const dailyBreakdown = consolidateByDay(periodSales).sort((a, b) => (a.date > b.date ? 1 : -1));

  let comparison: PeriodComparison | null = null;
  let comparisonUnavailableReason: string | null = null;

  if (previousTotals.transactionCount > 0) {
    comparison = {
      previousStart,
      previousEnd,
      basisDescription,
      previousTotals,
      revenueDeltaPaisa: totals.revenuePaisa - previousTotals.revenuePaisa,
      revenueDeltaPct: calculatePercentChange(totals.revenuePaisa, previousTotals.revenuePaisa),
      transactionDelta: totals.transactionCount - previousTotals.transactionCount,
      quantityDelta: Math.round((totals.quantity - previousTotals.quantity) * 1000) / 1000,
    };
  } else {
    const prevLabel =
      previousStart === previousEnd
        ? formatDisplayDate(previousStart, dateFormat)
        : `${formatDisplayDate(previousStart, dateFormat)} to ${formatDisplayDate(previousEnd, dateFormat)}`;
    comparisonUnavailableReason = `No recorded transactions exist for the comparison period (${prevLabel}), so a period-over-period comparison is omitted.`;
  }

  const observations: string[] = [];
  if (totals.transactionCount === 0) {
    observations.push('No sales were recorded during this reporting period.');
  } else {
    observations.push(
      `Recorded ${totals.transactionCount} ${totals.transactionCount === 1 ? 'transaction' : 'transactions'} totaling ${formatQuantity(totals.quantity)} ${totals.quantity === 1 ? 'unit' : 'units'} sold across ${itemBreakdown.length} distinct ${itemBreakdown.length === 1 ? 'item' : 'items'}.`,
    );

    if (highestByRevenue) {
      observations.push(
        `Highest recorded sales by revenue came from ${highestByRevenue.displayName} at ${formatCurrency(highestByRevenue.revenuePaisa, currencyDisplay)} (${highestByRevenue.revenueSharePct.toFixed(1)}% of period sales).`,
      );
    }

    if (highestByQuantity && highestByRevenue && highestByQuantity.normalizedName !== highestByRevenue.normalizedName) {
      observations.push(
        `Highest volume by quantity was ${highestByQuantity.displayName} with ${formatQuantity(highestByQuantity.quantity)} units sold.`,
      );
    }

    if (dailyBreakdown.length > 1) {
      const peakDay = [...dailyBreakdown].sort((a, b) =>
        a.revenuePaisa > b.revenuePaisa ? -1 : a.revenuePaisa < b.revenuePaisa ? 1 : 0,
      )[0];
      observations.push(
        `Peak active day was ${formatDisplayDate(peakDay.date, dateFormat)} with ${formatCurrency(peakDay.revenuePaisa, currencyDisplay)} across ${peakDay.transactionCount} ${peakDay.transactionCount === 1 ? 'sale' : 'sales'}.`,
      );
    }

    if (comparison) {
      const direction =
        comparison.revenueDeltaPaisa > 0n
          ? 'higher'
          : comparison.revenueDeltaPaisa < 0n
            ? 'lower'
            : 'unchanged compared';
      if (comparison.revenueDeltaPaisa === 0n) {
        observations.push(
          `Recorded sales revenue is unchanged compared to the comparison period (${formatCurrency(comparison.previousTotals.revenuePaisa, currencyDisplay)}).`,
        );
      } else {
        const absDelta =
          comparison.revenueDeltaPaisa < 0n ? -comparison.revenueDeltaPaisa : comparison.revenueDeltaPaisa;
        const pctText =
          comparison.revenueDeltaPct !== null
            ? ` (${comparison.revenueDeltaPct > 0 ? '+' : ''}${comparison.revenueDeltaPct.toFixed(1)}%)`
            : '';
        observations.push(
          `Recorded sales revenue is ${formatCurrency(absDelta, currencyDisplay)}${pctText} ${direction} than the comparison period (${formatCurrency(comparison.previousTotals.revenuePaisa, currencyDisplay)}).`,
        );
      }
    }
  }

  return {
    mode,
    title,
    periodLabel,
    startDate,
    endDate,
    generatedAt: new Date().toISOString(),
    totals,
    itemBreakdown,
    highestByRevenue,
    highestByQuantity,
    dailyBreakdown,
    transactions: periodSales,
    comparison,
    comparisonUnavailableReason,
    observations,
  };
}

export function getDistinctMonths(sales: readonly SaleRecord[]): string[] {
  const set = new Set<string>();
  for (const s of sales) {
    if (s.date.length >= 7) set.add(s.date.slice(0, 7));
  }
  return Array.from(set).sort((a, b) => (a > b ? -1 : 1));
}

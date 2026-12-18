import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  aggregateByItem,
  buildAnalyticsBundle,
  buildItemCatalog,
  computePeriodTotals,
  consolidateByDay,
  generatePeriodReport,
  getDashboardMetrics,
  getItemSuggestions,
  sortItemsByQuantity,
} from '../src/core/calculations';
import { calculateLineTotalPaisa, paisaToPkr } from '../src/core/money';
import type { SaleRecord } from '../src/core/types';

function makeSale(
  id: string,
  itemName: string,
  quantity: number,
  unitPricePaisa: number,
  date: string,
  createdAt?: string,
): SaleRecord {
  const totalPaisa = calculateLineTotalPaisa(quantity, unitPricePaisa);
  const ts = createdAt ?? `${date}T10:00:00.000Z`;
  return {
    id,
    itemName,
    itemNameNormalized: itemName.trim().replace(/\s+/g, ' ').toLowerCase(),
    quantity,
    unitPricePaisa,
    totalPaisa,
    unitPricePkr: paisaToPkr(unitPricePaisa),
    totalPkr: paisaToPkr(totalPaisa),
    date,
    createdAt: ts,
    updatedAt: ts,
  };
}

describe('Financial calculations, consolidation, analytics, and reports', () => {
  it('handles an empty database without fabricating any figures', () => {
    const metrics = getDashboardMetrics([], '2026-12-18');
    assert.equal(metrics.today.revenuePaisa, 0n);
    assert.equal(metrics.today.transactionCount, 0);
    assert.equal(metrics.today.averageTransactionPaisa, 0n);
    assert.equal(metrics.allTime.revenuePaisa, 0n);
    assert.deepEqual(aggregateByItem([]), []);
    assert.deepEqual(consolidateByDay([]), []);

    const analytics = buildAnalyticsBundle([], '2026-12-01', '2026-12-18', '2026-12-18');
    assert.equal(analytics.dailySales.length, 0);
    assert.equal(analytics.topItemsByRevenue.length, 0);

    const report = generatePeriodReport(
      [],
      'daily',
      {
        dailyDate: '2026-12-18',
        weeklyAnchorDate: '2026-12-18',
        monthYM: '2026-12',
        customStart: '2026-12-18',
        customEnd: '2026-12-18',
      },
      'DD-MM-YYYY',
      'Rs.',
    );
    assert.equal(report.totals.revenuePaisa, 0n);
    assert.equal(report.comparison, null);
    assert.ok(report.comparisonUnavailableReason);
  });

  it('consolidates 5 same-day sales while keeping every record independent', () => {
    const sales = [
      makeSale('T1', 'Rice', 5, 25000, '2026-12-18', '2026-12-18T05:00:00Z'), // 1,250
      makeSale('T2', 'rice', 2, 26000, '2026-12-18', '2026-12-18T06:00:00Z'), // 520
      makeSale('T3', 'Sugar', 10, 15000, '2026-12-18', '2026-12-18T07:00:00Z'), // 1,500
      makeSale('T4', 'Oil', 1, 58050, '2026-12-18', '2026-12-18T08:00:00Z'), // 580.50
      makeSale('T5', 'Tea', 1.5, 40000, '2026-12-18', '2026-12-18T09:00:00Z'), // 600
    ];

    const days = consolidateByDay(sales);
    assert.equal(days.length, 1);
    const day = days[0];
    assert.equal(day.transactionCount, 5);
    assert.equal(day.transactions.length, 5);
    assert.equal(day.revenuePaisa, 445050n); // Rs. 4,450.50
    assert.equal(day.quantity, 19.5);
    assert.equal(day.averageTransactionPaisa, 89010n); // 445050 / 5 = 89010

    // Rice aggregated case-insensitively across T1 + T2 (1,770 Rs) without mutating T1.itemName
    assert.equal(sales[0].itemName, 'Rice');
    assert.equal(day.items.length, 4);
    assert.equal(day.items[0].normalizedName, 'rice');
    assert.equal(day.items[0].revenuePaisa, 177000n);
    assert.equal(day.items[0].quantity, 7);

    // Highest quantity is Sugar (10 units) even though highest revenue is Rice (Rs. 1,770)
    const byQty = sortItemsByQuantity(day.items);
    assert.equal(byQty[0].normalizedName, 'sugar');
    assert.equal(byQty[0].quantity, 10);
  });

  it('guards against corrupted NaN/Infinity values and avoids decimal quantity drift', () => {
    const sales = [
      makeSale('A', 'Spice', 0.1, 10000, '2026-12-18'),
      makeSale('B', 'Spice', 0.2, 10000, '2026-12-18'),
      {
        ...makeSale('C', 'Bad', 1, 100, '2026-12-18'),
        totalPaisa: Number.NaN,
        quantity: Number.POSITIVE_INFINITY,
      },
    ];
    const totals = computePeriodTotals(sales);
    assert.equal(totals.quantity, 0.3);
    assert.equal(totals.revenuePaisa, 3000n);
    assert.equal(Number.isNaN(totals.quantity), false);
  });

  it('computes accurate multi-period dashboard metrics and report comparisons', () => {
    const sales = [
      makeSale('D0', 'Rice', 4, 25000, '2026-12-18'), // Today: 1,000
      makeSale('D1', 'Rice', 2, 25000, '2026-12-17'), // Yesterday: 500
      makeSale('D6', 'Flour', 1, 200000, '2026-12-12'), // Within last 7 days: 2,000
      makeSale('D10', 'Sugar', 2, 15000, '2026-12-08'), // Current month, outside last 7: 300
      makeSale('PM', 'Tea', 2, 50000, '2026-11-20'), // Prev month: 1,000
      makeSale('PY', 'Oil', 2, 50000, '2025-12-20'), // Prev year: 1,000
    ];

    const m = getDashboardMetrics(sales, '2026-12-18');
    assert.equal(m.today.revenuePaisa, 100000n);
    assert.equal(m.yesterday.revenuePaisa, 50000n);
    assert.equal(m.last7Days.revenuePaisa, 350000n);
    assert.equal(m.currentMonth.revenuePaisa, 380000n);
    assert.equal(m.previousMonth.revenuePaisa, 100000n);
    assert.equal(m.currentYear.revenuePaisa, 480000n);
    assert.equal(m.allTime.revenuePaisa, 580000n);

    // Daily report includes comparison against yesterday (1,000 vs 500 = +100%)
    const daily = generatePeriodReport(
      sales,
      'daily',
      {
        dailyDate: '2026-12-18',
        weeklyAnchorDate: '2026-12-18',
        monthYM: '2026-12',
        customStart: '2026-12-17',
        customEnd: '2026-12-18',
      },
      'DD-MM-YYYY',
      'Rs.',
    );
    assert.ok(daily.comparison);
    assert.equal(daily.comparison.revenueDeltaPaisa, 50000n);
    assert.equal(daily.comparison.revenueDeltaPct, 100);

    // Analytics bundle sums match filtered totals
    const bundle = buildAnalyticsBundle(sales, '2026-12-01', '2026-12-31', '2026-12-18');
    const dailySum = bundle.dailySales.reduce((acc, p) => acc + BigInt(p.revenuePaisa), 0n);
    assert.equal(dailySum, 380000n);
  });

  it('ranks autocomplete item suggestions by prefix match then substring and frequency', () => {
    const sales = [
      makeSale('1', 'Brown Rice', 1, 30000, '2026-12-15'),
      makeSale('2', 'Brown Rice', 1, 30000, '2026-12-16'),
      makeSale('3', 'Rice', 1, 25000, '2026-12-17'),
      makeSale('4', 'Rigatoni', 1, 20000, '2026-12-14'),
      makeSale('5', 'Sugar', 1, 15000, '2026-12-18'),
    ];
    const catalog = buildItemCatalog(sales);
    const matches = getItemSuggestions(catalog, 'ri');
    // Prefix matches ("Rice", "Rigatoni") must appear before substring match ("Brown Rice")
    assert.equal(matches[0].displayName, 'Rice');
    assert.equal(matches[1].displayName, 'Rigatoni');
    assert.equal(matches[2].displayName, 'Brown Rice');
    assert.equal(matches.length, 3);
  });
});

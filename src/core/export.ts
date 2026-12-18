import { formatDisplayDate, formatTimestamp } from './dates';
import { formatCurrency, formatQuantity, paisaToInputString } from './money';
import type {
  BackupPayload,
  BusinessNote,
  CurrencyDisplayOption,
  DateFormatOption,
  GeneratedReport,
  SaleRecord,
  ShopSettings,
} from './types';

const FORMULA_PREFIX = /^[=+\-@\t\r]/;

/**
 * Escapes a single CSV cell per RFC 4180 and neutralizes spreadsheet formula injection.
 */
export function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const safe = FORMULA_PREFIX.test(raw) ? `'${raw}` : raw;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

function toCsvLines(rows: ReadonlyArray<ReadonlyArray<string | number>>): string {
  return rows.map((row) => row.map((cell) => escapeCsvCell(cell)).join(',')).join('\r\n');
}

export function buildSalesCsv(
  sales: readonly SaleRecord[],
  dateFormat: DateFormatOption,
  timeZone: string,
): string {
  const header = [
    'Transaction ID',
    'Date',
    'Item Name',
    'Quantity',
    'Unit Price (PKR)',
    'Total Sale (PKR)',
    'Created At',
    'Last Updated At',
  ];

  const rows = sales.map((s) => [
    s.id,
    formatDisplayDate(s.date, dateFormat),
    s.itemName,
    formatQuantity(s.quantity),
    paisaToInputString(s.unitPricePaisa),
    paisaToInputString(s.totalPaisa),
    formatTimestamp(s.createdAt, timeZone, dateFormat),
    formatTimestamp(s.updatedAt, timeZone, dateFormat),
  ]);

  return toCsvLines([header, ...rows]);
}

export function buildReportCsv(
  report: GeneratedReport,
  shopName: string,
  dateFormat: DateFormatOption,
  currencyDisplay: CurrencyDisplayOption,
  timeZone: string,
): string {
  const rows: Array<Array<string | number>> = [
    ['Shop Name', shopName],
    ['Report', report.title],
    ['Reporting Period', report.periodLabel],
    ['Generated At', formatTimestamp(report.generatedAt, timeZone, dateFormat)],
    ['Note', 'Recorded sales revenue only. Purchase costs and profit are not tracked.'],
    [],
    ['Summary Metric', 'Value'],
    ['Total Recorded Sales', formatCurrency(report.totals.revenuePaisa, currencyDisplay)],
    ['Total Transactions', report.totals.transactionCount],
    ['Total Quantity Sold', formatQuantity(report.totals.quantity)],
    ['Average Transaction Value', formatCurrency(report.totals.averageTransactionPaisa, currencyDisplay)],
  ];

  if (report.comparison) {
    rows.push(
      ['Comparison Basis', report.comparison.basisDescription],
      [
        'Previous Period Recorded Sales',
        formatCurrency(report.comparison.previousTotals.revenuePaisa, currencyDisplay),
      ],
      [
        'Revenue Difference',
        formatCurrency(report.comparison.revenueDeltaPaisa, currencyDisplay, { showPlusSign: true }),
      ],
    );
  }

  rows.push(
    [],
    ['Item-Wise Sales Breakdown'],
    ['Item Name', 'Transactions', 'Quantity Sold', 'Avg. Unit Price (PKR)', 'Recorded Sales (PKR)', 'Share (%)'],
    ...report.itemBreakdown.map((item) => [
      item.displayName,
      item.transactionCount,
      formatQuantity(item.quantity),
      paisaToInputString(item.averageUnitPricePaisa),
      paisaToInputString(item.revenuePaisa),
      item.revenueSharePct.toFixed(1),
    ]),
  );

  if (report.dailyBreakdown.length > 0) {
    rows.push(
      [],
      ['Daily Breakdown'],
      ['Date', 'Transactions', 'Items Sold', 'Avg. Transaction (PKR)', 'Recorded Sales (PKR)'],
      ...report.dailyBreakdown.map((day) => [
        formatDisplayDate(day.date, dateFormat),
        day.transactionCount,
        formatQuantity(day.quantity),
        paisaToInputString(day.averageTransactionPaisa),
        paisaToInputString(day.revenuePaisa),
      ]),
    );
  }

  rows.push(
    [],
    ['Individual Transactions'],
    ['Transaction ID', 'Date', 'Item Name', 'Quantity', 'Unit Price (PKR)', 'Total Sale (PKR)'],
    ...report.transactions.map((txn) => [
      txn.id,
      formatDisplayDate(txn.date, dateFormat),
      txn.itemName,
      formatQuantity(txn.quantity),
      paisaToInputString(txn.unitPricePaisa),
      paisaToInputString(txn.totalPaisa),
    ]),
  );

  return toCsvLines(rows);
}

export function buildBackupJson(
  sales: readonly SaleRecord[],
  notes: readonly BusinessNote[],
  settings: ShopSettings,
): string {
  const payload: BackupPayload = {
    app: 'karachi-smart-shop-manager',
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    sales: [...sales],
    notes: [...notes],
    settings: {
      shopName: settings.shopName,
      currencyDisplay: settings.currencyDisplay,
      dateFormat: settings.dateFormat,
      theme: settings.theme,
      timezone: settings.timezone,
    },
  };
  return JSON.stringify(payload, null, 2);
}

export function triggerFileDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

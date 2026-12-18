/** Canonical local calendar date stored as YYYY-MM-DD (interpreted in business timezone, default Asia/Karachi). */
export type ISODateString = string;

export type NavSection =
  | 'dashboard'
  | 'add-sale'
  | 'history'
  | 'analytics'
  | 'reports'
  | 'notes'
  | 'settings';

export type CurrencyDisplayOption = 'Rs.' | 'PKR';
export type DateFormatOption = 'DD-MM-YYYY' | 'DD/MM/YYYY' | 'YYYY-MM-DD';
export type ThemeOption = 'dark' | 'light' | 'cafe' | 'blueprint';

export interface SaleRecord {
  id: string;
  itemName: string;
  itemNameNormalized: string;
  quantity: number;
  /** Exact integer unit price in paisa (1 PKR = 100 paisa). Authoritative for calculations. */
  unitPricePaisa: number;
  /** Exact integer total in paisa (quantity * unitPricePaisa, rounded half-up to nearest paisa). */
  totalPaisa: number;
  /** Unit price in PKR derived directly from unitPricePaisa for record readability/export. */
  unitPricePkr: number;
  /** Total sale amount in PKR derived directly from totalPaisa for record readability/export. */
  totalPkr: number;
  /** Local business calendar date (YYYY-MM-DD). */
  date: ISODateString;
  /** ISO-8601 UTC creation timestamp. */
  createdAt: string;
  /** ISO-8601 UTC last updated timestamp. */
  updatedAt: string;
}

export interface SaleFormInput {
  itemName: string;
  quantity: string | number;
  price: string | number;
  date: string;
}

export const NOTE_CATEGORIES = [
  'Daily Observation',
  'Shop Activity',
  'Operational Reminder',
  'Future Plan',
  'Business Idea',
  'Pending Activity',
  'Special Note',
] as const;

export type NoteCategory = (typeof NOTE_CATEGORIES)[number];

export const NOTE_PRIORITIES = ['Low', 'Medium', 'High'] as const;
export type NotePriority = (typeof NOTE_PRIORITIES)[number];

export interface BusinessNote {
  id: string;
  date: ISODateString;
  title: string;
  description: string;
  category: NoteCategory;
  priority?: NotePriority;
  createdAt: string;
  updatedAt: string;
}

export interface NoteFormInput {
  date: string;
  title: string;
  description: string;
  category: NoteCategory;
  priority?: NotePriority | '';
}

export interface ShopSettings {
  id: 'default';
  shopName: string;
  currencyDisplay: CurrencyDisplayOption;
  dateFormat: DateFormatOption;
  theme: ThemeOption;
  timezone: string;
  updatedAt: string;
}

export type ShopSettingsInput = Omit<ShopSettings, 'id' | 'updatedAt'>;

export interface BackupPayload {
  app: 'karachi-smart-shop-manager';
  schemaVersion: 1;
  exportedAt: string;
  sales: SaleRecord[];
  notes: BusinessNote[];
  settings?: ShopSettingsInput;
}

export type RestoreMode = 'merge' | 'replace';

export interface RestoreResult {
  salesAdded: number;
  salesSkipped: number;
  notesAdded: number;
  notesSkipped: number;
  settingsUpdated: boolean;
}

export type QuickDatePreset =
  | 'all'
  | 'today'
  | 'yesterday'
  | 'last-7'
  | 'last-30'
  | 'this-month'
  | 'prev-month'
  | 'this-year'
  | 'custom';

export type ReportMode = 'daily' | 'weekly' | 'monthly' | 'custom';

export interface PeriodTotals {
  revenuePaisa: bigint;
  quantity: number;
  transactionCount: number;
  averageTransactionPaisa: bigint;
}

export interface ItemSummary {
  normalizedName: string;
  displayName: string;
  revenuePaisa: bigint;
  quantity: number;
  transactionCount: number;
  averageUnitPricePaisa: bigint;
  revenueSharePct: number;
  lastSoldDate: ISODateString;
}

export interface DailySummary {
  date: ISODateString;
  revenuePaisa: bigint;
  quantity: number;
  transactionCount: number;
  averageTransactionPaisa: bigint;
  items: ItemSummary[];
  transactions: SaleRecord[];
}

export interface ItemSuggestion {
  normalizedName: string;
  displayName: string;
  usageCount: number;
  lastUnitPricePaisa: number;
  lastSoldDate: ISODateString;
}

export interface DashboardMetrics {
  today: PeriodTotals;
  todayRange: { start: ISODateString; end: ISODateString };
  todayDistinctItems: number;
  yesterday: PeriodTotals;
  yesterdayRange: { start: ISODateString; end: ISODateString };
  last7Days: PeriodTotals;
  last7DaysRange: { start: ISODateString; end: ISODateString };
  currentMonth: PeriodTotals;
  currentMonthRange: { start: ISODateString; end: ISODateString };
  previousMonth: PeriodTotals;
  previousMonthRange: { start: ISODateString; end: ISODateString };
  currentYear: PeriodTotals;
  currentYearRange: { start: ISODateString; end: ISODateString };
  allTime: PeriodTotals;
}

export interface PeriodComparison {
  previousStart: ISODateString;
  previousEnd: ISODateString;
  basisDescription: string;
  previousTotals: PeriodTotals;
  revenueDeltaPaisa: bigint;
  revenueDeltaPct: number | null;
  transactionDelta: number;
  quantityDelta: number;
}

export interface GeneratedReport {
  mode: ReportMode;
  title: string;
  periodLabel: string;
  startDate: ISODateString;
  endDate: ISODateString;
  generatedAt: string;
  totals: PeriodTotals;
  itemBreakdown: ItemSummary[];
  highestByRevenue: ItemSummary | null;
  highestByQuantity: ItemSummary | null;
  dailyBreakdown: DailySummary[];
  transactions: SaleRecord[];
  comparison: PeriodComparison | null;
  comparisonUnavailableReason: string | null;
  observations: string[];
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  title: string;
  detail?: string;
}

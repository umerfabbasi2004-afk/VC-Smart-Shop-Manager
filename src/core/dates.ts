import type { DateFormatOption, ISODateString, QuickDatePreset } from './types';

export const DEFAULT_TIMEZONE = 'Asia/Karachi';

export const COMMON_TIMEZONES = [
  'Asia/Karachi',
  'Asia/Dubai',
  'Asia/Riyadh',
  'Asia/Kolkata',
  'Asia/Dhaka',
  'Europe/London',
  'UTC',
] as const;

const SHORT_MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
] as const;

const FULL_MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
] as const;

const SHORT_WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

export function isValidTimeZone(tz: string): boolean {
  if (!tz || typeof tz !== 'string') return false;
  try {
    Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

function resolveTimeZone(tz?: string): string {
  return tz && isValidTimeZone(tz) ? tz : DEFAULT_TIMEZONE;
}

/**
 * Returns today's calendar date (YYYY-MM-DD) in the business timezone (default Asia/Karachi).
 * Uses Intl.DateTimeFormat.formatToParts so host OS timezone and DST never shift Karachi midnight.
 */
export function getTodayInTimeZone(
  now: Date = new Date(),
  timeZone: string = DEFAULT_TIMEZONE,
): ISODateString {
  const safeTz = resolveTimeZone(timeZone);
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: safeTz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);

  const year = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}

/** Validates that a string is a genuine calendar date formatted as YYYY-MM-DD. */
export function isValidISODate(dateStr: unknown): dateStr is ISODateString {
  if (typeof dateStr !== 'string') return false;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;

  const year = Number(dateStr.slice(0, 4));
  const month = Number(dateStr.slice(5, 7));
  const day = Number(dateStr.slice(8, 10));

  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }

  const probe = new Date(Date.UTC(year, month - 1, day));
  return (
    probe.getUTCFullYear() === year &&
    probe.getUTCMonth() === month - 1 &&
    probe.getUTCDate() === day
  );
}

export function isValidYearMonth(ym: unknown): ym is string {
  if (typeof ym !== 'string' || !/^\d{4}-\d{2}$/.test(ym)) return false;
  const year = Number(ym.slice(0, 4));
  const month = Number(ym.slice(5, 7));
  return year >= 1900 && year <= 2100 && month >= 1 && month <= 12;
}

/** Formats canonical YYYY-MM-DD into the shop's configured display format (default DD-MM-YYYY). */
export function formatDisplayDate(
  isoDate: ISODateString,
  format: DateFormatOption = 'DD-MM-YYYY',
): string {
  if (!isValidISODate(isoDate)) return isoDate || '—';
  const [y, m, d] = isoDate.split('-');
  switch (format) {
    case 'DD/MM/YYYY':
      return `${d}/${m}/${y}`;
    case 'YYYY-MM-DD':
      return `${y}-${m}-${d}`;
    case 'DD-MM-YYYY':
    default:
      return `${d}-${m}-${y}`;
  }
}

/**
 * Parses a user-typed date string in DD-MM-YYYY, DD/MM/YYYY, or YYYY-MM-DD into canonical YYYY-MM-DD.
 * Returns null if the string is malformed or represents an impossible calendar date (e.g. 31-02-2026).
 */
export function parseFlexibleDateInput(input: string): ISODateString | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  // YYYY-MM-DD
  if (/^\d{4}-\d{1,2}-\d{1,2}$/.test(trimmed)) {
    const [y, m, d] = trimmed.split('-');
    const candidate = `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
    return isValidISODate(candidate) ? candidate : null;
  }

  // DD-MM-YYYY or DD/MM/YYYY
  if (/^\d{1,2}[-/]\d{1,2}[-/]\d{4}$/.test(trimmed)) {
    const [d, m, y] = trimmed.split(/[-/]/);
    const candidate = `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
    return isValidISODate(candidate) ? candidate : null;
  }

  return null;
}

export function formatShortChartDate(isoDate: ISODateString): string {
  if (!isValidISODate(isoDate)) return isoDate;
  const monthIdx = Number(isoDate.slice(5, 7)) - 1;
  const day = Number(isoDate.slice(8, 10));
  return `${day} ${SHORT_MONTHS[monthIdx]}`;
}

export function formatDayAndDate(
  isoDate: ISODateString,
  format: DateFormatOption = 'DD-MM-YYYY',
): string {
  if (!isValidISODate(isoDate)) return isoDate;
  const [y, m, d] = isoDate.split('-').map(Number);
  const weekday = SHORT_WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  return `${weekday}, ${formatDisplayDate(isoDate, format)}`;
}

export function formatMonthLabel(yearMonth: string): string {
  if (!isValidYearMonth(yearMonth)) return yearMonth;
  const y = yearMonth.slice(0, 4);
  const monthIdx = Number(yearMonth.slice(5, 7)) - 1;
  return `${SHORT_MONTHS[monthIdx]} ${y}`;
}

export function formatFullMonthLabel(yearMonth: string): string {
  if (!isValidYearMonth(yearMonth)) return yearMonth;
  const y = yearMonth.slice(0, 4);
  const monthIdx = Number(yearMonth.slice(5, 7)) - 1;
  return `${FULL_MONTHS[monthIdx]} ${y}`;
}

/** Formats an ISO UTC timestamp in the business timezone with 12-hour clock. */
export function formatTimestamp(
  isoTimestamp: string,
  timeZone: string = DEFAULT_TIMEZONE,
  dateFormat: DateFormatOption = 'DD-MM-YYYY',
): string {
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) return '—';

  const safeTz = resolveTimeZone(timeZone);
  const localDate = getTodayInTimeZone(date, safeTz);
  const timeStr = new Intl.DateTimeFormat('en-US', {
    timeZone: safeTz,
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(date);

  return `${formatDisplayDate(localDate, dateFormat)}, ${timeStr}`;
}

/** Adds or subtracts whole calendar days from a canonical YYYY-MM-DD using UTC arithmetic. */
export function addDays(isoDate: ISODateString, deltaDays: number): ISODateString {
  if (!isValidISODate(isoDate)) {
    throw new Error(`Invalid ISO date: ${isoDate}`);
  }
  const [y, m, d] = isoDate.split('-').map(Number);
  const next = new Date(Date.UTC(y, m - 1, d + Math.trunc(deltaDays)));
  const ny = String(next.getUTCFullYear()).padStart(4, '0');
  const nm = String(next.getUTCMonth() + 1).padStart(2, '0');
  const nd = String(next.getUTCDate()).padStart(2, '0');
  return `${ny}-${nm}-${nd}`;
}

/** Returns integer difference (end - start) in calendar days. */
export function diffDays(startIso: ISODateString, endIso: ISODateString): number {
  const [sy, sm, sd] = startIso.split('-').map(Number);
  const [ey, em, ed] = endIso.split('-').map(Number);
  const startMs = Date.UTC(sy, sm - 1, sd);
  const endMs = Date.UTC(ey, em - 1, ed);
  return Math.round((endMs - startMs) / 86_400_000);
}

/** Returns exact start and end ISO dates for a YYYY-MM calendar month (handles leap years). */
export function getMonthRange(yearMonth: string): { start: ISODateString; end: ISODateString } {
  const year = Number(yearMonth.slice(0, 4));
  const month = Number(yearMonth.slice(5, 7));
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return {
    start: `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-01`,
    end: `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`,
  };
}

export function shiftYearMonth(yearMonth: string, deltaMonths: number): string {
  const year = Number(yearMonth.slice(0, 4));
  const month = Number(yearMonth.slice(5, 7)) - 1;
  const shifted = new Date(Date.UTC(year, month + Math.trunc(deltaMonths), 1));
  return `${String(shifted.getUTCFullYear()).padStart(4, '0')}-${String(shifted.getUTCMonth() + 1).padStart(2, '0')}`;
}

export function getYearRange(year: number): { start: ISODateString; end: ISODateString } {
  const y = String(year).padStart(4, '0');
  return { start: `${y}-01-01`, end: `${y}-12-31` };
}

/** Returns the Monday starting the calendar week containing isoDate. */
export function getWeekStartMonday(isoDate: ISODateString): ISODateString {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dayOfWeek = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0=Sun..6=Sat
  const offsetFromMonday = (dayOfWeek + 6) % 7;
  return addDays(isoDate, -offsetFromMonday);
}

export function getWeekRangeMonday(isoDate: ISODateString): { start: ISODateString; end: ISODateString } {
  const start = getWeekStartMonday(isoDate);
  return { start, end: addDays(start, 6) };
}

/** Enumerates every calendar date inclusively from startIso to endIso (capped safely at maxDays). */
export function enumerateDates(
  startIso: ISODateString,
  endIso: ISODateString,
  maxDays = 400,
): ISODateString[] {
  if (!isValidISODate(startIso) || !isValidISODate(endIso) || startIso > endIso) {
    return [];
  }
  const span = diffDays(startIso, endIso) + 1;
  const count = Math.min(span, maxDays);
  const result: ISODateString[] = [];
  for (let i = 0; i < count; i++) {
    result.push(addDays(startIso, i));
  }
  return result;
}

export function enumerateMonths(startYM: string, endYM: string, maxMonths = 60): string[] {
  if (!isValidYearMonth(startYM) || !isValidYearMonth(endYM) || startYM > endYM) {
    return [];
  }
  const result: string[] = [];
  let cursor = startYM;
  while (cursor <= endYM && result.length < maxMonths) {
    result.push(cursor);
    cursor = shiftYearMonth(cursor, 1);
  }
  return result;
}

export function getQuickDateRange(
  preset: QuickDatePreset,
  todayIso: ISODateString,
): { start: ISODateString | null; end: ISODateString | null } {
  switch (preset) {
    case 'today':
      return { start: todayIso, end: todayIso };
    case 'yesterday': {
      const y = addDays(todayIso, -1);
      return { start: y, end: y };
    }
    case 'last-7':
      return { start: addDays(todayIso, -6), end: todayIso };
    case 'last-30':
      return { start: addDays(todayIso, -29), end: todayIso };
    case 'this-month':
      return getMonthRange(todayIso.slice(0, 7));
    case 'prev-month':
      return getMonthRange(shiftYearMonth(todayIso.slice(0, 7), -1));
    case 'this-year':
      return getYearRange(Number(todayIso.slice(0, 4)));
    case 'all':
    case 'custom':
    default:
      return { start: null, end: null };
  }
}

export function getDateFormatPlaceholder(format: DateFormatOption): string {
  return format;
}

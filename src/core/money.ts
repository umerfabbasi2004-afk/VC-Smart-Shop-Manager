import type { CurrencyDisplayOption } from './types';

/** 9 trillion PKR in paisa — safely below Number.MAX_SAFE_INTEGER (9,007,199,254,740,991). */
export const MAX_SAFE_PAISA = 9_000_000_000_000_00n;
export const MAX_SAFE_QUANTITY_MILLI = 1_000_000_000_000n; // 1,000,000,000.000 units

export type ParsePriceResult =
  | { ok: true; paisa: number }
  | { ok: false; error: string };

export type ParseQuantityResult =
  | { ok: true; quantity: number; milli: bigint }
  | { ok: false; error: string };

/**
 * Parses a PKR price string or number into exact integer paisa without floating-point arithmetic.
 * Accepts non-negative values with up to 2 decimal places (e.g. "0", "250", "19.99", ".50").
 */
export function parsePriceToPaisa(input: string | number | null | undefined): ParsePriceResult {
  if (input === null || input === undefined) {
    return { ok: false, error: 'Price is required.' };
  }

  let raw: string;
  if (typeof input === 'number') {
    if (!Number.isFinite(input)) {
      return { ok: false, error: 'Price must be a valid finite number.' };
    }
    if (input < 0) {
      return { ok: false, error: 'Price cannot be negative.' };
    }
    raw = input.toFixed(6).replace(/\.?0+$/, '') || '0';
  } else {
    raw = input.trim();
  }

  if (raw.length === 0) {
    return { ok: false, error: 'Price is required.' };
  }

  if (raw.startsWith('-')) {
    return { ok: false, error: 'Price cannot be negative.' };
  }

  const normalized = raw.startsWith('.') ? `0${raw}` : raw;

  if (!/^\d+(\.\d+)?$/.test(normalized)) {
    return { ok: false, error: 'Enter a valid numeric price (e.g. 250 or 250.50).' };
  }

  const [wholePart, fracPart = ''] = normalized.split('.');
  if (fracPart.length > 2) {
    return { ok: false, error: 'Price supports at most 2 decimal places (paisa).' };
  }

  const wholePaisa = BigInt(wholePart) * 100n;
  const fracPaisa = BigInt(fracPart.padEnd(2, '0'));
  const totalPaisa = wholePaisa + fracPaisa;

  if (totalPaisa > MAX_SAFE_PAISA) {
    return { ok: false, error: 'Price exceeds the maximum supported amount.' };
  }

  return { ok: true, paisa: Number(totalPaisa) };
}

/**
 * Parses a quantity string or number into an exact positive number and milli-unit BigInt.
 * Supports up to 3 decimal places for fractional shop weights/measures (e.g. 0.5 kg, 1.25 m).
 */
export function parseQuantity(input: string | number | null | undefined): ParseQuantityResult {
  if (input === null || input === undefined) {
    return { ok: false, error: 'Quantity is required.' };
  }

  let raw: string;
  if (typeof input === 'number') {
    if (!Number.isFinite(input)) {
      return { ok: false, error: 'Quantity must be a valid finite number.' };
    }
    if (input <= 0) {
      return { ok: false, error: 'Quantity must be greater than zero.' };
    }
    raw = input.toFixed(6).replace(/\.?0+$/, '') || '0';
  } else {
    raw = input.trim();
  }

  if (raw.length === 0) {
    return { ok: false, error: 'Quantity is required.' };
  }

  if (raw.startsWith('-')) {
    return { ok: false, error: 'Quantity must be greater than zero.' };
  }

  const normalized = raw.startsWith('.') ? `0${raw}` : raw;

  if (!/^\d+(\.\d+)?$/.test(normalized)) {
    return { ok: false, error: 'Enter a valid quantity (e.g. 5 or 1.5).' };
  }

  const [wholePart, fracPart = ''] = normalized.split('.');
  if (fracPart.length > 3) {
    return { ok: false, error: 'Quantity supports at most 3 decimal places.' };
  }

  const milli = BigInt(wholePart) * 1000n + BigInt(fracPart.padEnd(3, '0'));
  if (milli <= 0n) {
    return { ok: false, error: 'Quantity must be greater than zero.' };
  }
  if (milli > MAX_SAFE_QUANTITY_MILLI) {
    return { ok: false, error: 'Quantity exceeds the maximum supported value.' };
  }

  const quantity = Number(milli) / 1000;
  return { ok: true, quantity, milli };
}

/** Converts a validated positive quantity number into an exact milli-unit BigInt. Returns 0n if invalid. */
export function safeQuantityToMilli(quantity: unknown): bigint {
  if (typeof quantity !== 'number' || !Number.isFinite(quantity) || quantity <= 0) {
    return 0n;
  }
  const fixed = quantity.toFixed(3);
  const [whole, frac = '000'] = fixed.split('.');
  try {
    const milli = BigInt(whole) * 1000n + BigInt(frac.padEnd(3, '0').slice(0, 3));
    return milli > 0n ? milli : 0n;
  } catch {
    return 0n;
  }
}

/** Safely converts an unknown paisa value into a non-negative BigInt. Invalid values return 0n. */
export function safePaisa(value: unknown): bigint {
  if (typeof value === 'bigint') {
    return value >= 0n ? value : 0n;
  }
  if (typeof value === 'number' && Number.isSafeInteger(value) && value >= 0) {
    return BigInt(value);
  }
  return 0n;
}

/**
 * Calculates exact line total in integer paisa using BigInt arithmetic with half-up rounding.
 * Throws if inputs are invalid or the total exceeds MAX_SAFE_PAISA.
 */
export function calculateLineTotalPaisa(quantity: number, unitPricePaisa: number): number {
  if (!Number.isSafeInteger(unitPricePaisa) || unitPricePaisa < 0) {
    throw new Error('Unit price in paisa must be a non-negative safe integer.');
  }
  const parsedQty = parseQuantity(quantity);
  if (!parsedQty.ok) {
    throw new Error(parsedQty.error);
  }
  const numerator = parsedQty.milli * BigInt(unitPricePaisa);
  const rounded = (numerator + 500n) / 1000n;
  if (rounded > MAX_SAFE_PAISA) {
    throw new Error('Calculated total exceeds the maximum supported amount.');
  }
  return Number(rounded);
}

/** Converts integer paisa to PKR number for storage transparency and display/chart axes. */
export function paisaToPkr(paisa: number | bigint): number {
  if (typeof paisa === 'bigint') {
    return Number(paisa) / 100;
  }
  if (!Number.isFinite(paisa)) return 0;
  return paisa / 100;
}

/** Formats integer paisa as an input-ready decimal PKR string (e.g. 25050 -> "250.50", 25000 -> "250"). */
export function paisaToInputString(paisa: number | bigint): string {
  const safe = safePaisa(paisa);
  const rupees = safe / 100n;
  const rem = safe % 100n;
  if (rem === 0n) return rupees.toString();
  return `${rupees.toString()}.${rem.toString().padStart(2, '0')}`;
}

/** Exact half-up division of a non-negative BigInt paisa total by a positive integer count. */
export function dividePaisaRound(totalPaisa: bigint, count: number): bigint {
  if (!Number.isFinite(count) || count <= 0 || totalPaisa <= 0n) {
    return 0n;
  }
  const divisor = BigInt(Math.trunc(count));
  if (divisor <= 0n) return 0n;
  return (totalPaisa * 2n + divisor) / (divisor * 2n);
}

/** Exact half-up average unit price in paisa given total revenue in paisa and total quantity in milli-units. */
export function dividePaisaByMilli(totalPaisa: bigint, quantityMilli: bigint): bigint {
  if (quantityMilli <= 0n || totalPaisa <= 0n) return 0n;
  const scaled = totalPaisa * 1000n;
  return (scaled * 2n + quantityMilli) / (quantityMilli * 2n);
}

function addThousandsCommas(digits: string): string {
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

export interface FormatCurrencyOptions {
  showZeroDecimals?: boolean;
  showPlusSign?: boolean;
}

/**
 * Formats integer paisa into exact PKR currency strings using standard grouping:
 * e.g. Rs. 1,250 · Rs. 25,000 · Rs. 150,000 · Rs. 1,250,000 · Rs. 1,250.50
 */
export function formatCurrency(
  paisa: number | bigint,
  currencyDisplay: CurrencyDisplayOption = 'Rs.',
  options: FormatCurrencyOptions = {},
): string {
  let value: bigint;
  if (typeof paisa === 'bigint') {
    value = paisa;
  } else if (typeof paisa === 'number' && Number.isFinite(paisa)) {
    value = BigInt(Math.round(paisa));
  } else {
    value = 0n;
  }

  const isNegative = value < 0n;
  const abs = isNegative ? -value : value;
  const rupees = abs / 100n;
  const rem = abs % 100n;

  const rupeesFormatted = addThousandsCommas(rupees.toString());
  const decimalPart =
    rem !== 0n || options.showZeroDecimals ? `.${rem.toString().padStart(2, '0')}` : '';

  const sign = isNegative ? '-' : options.showPlusSign && value > 0n ? '+' : '';
  return `${sign}${currencyDisplay} ${rupeesFormatted}${decimalPart}`;
}

/** Compact currency label for chart axes (e.g. Rs. 0, Rs. 5k, Rs. 1.2M). */
export function formatCompactCurrency(
  pkrAmount: number,
  currencyDisplay: CurrencyDisplayOption = 'Rs.',
): string {
  if (!Number.isFinite(pkrAmount)) return `${currencyDisplay} 0`;
  const abs = Math.abs(pkrAmount);
  const sign = pkrAmount < 0 ? '-' : '';
  if (abs >= 1_000_000_000) {
    return `${sign}${currencyDisplay} ${(abs / 1_000_000_000).toFixed(abs >= 10_000_000_000 ? 0 : 1).replace(/\.0$/, '')}B`;
  }
  if (abs >= 1_000_000) {
    return `${sign}${currencyDisplay} ${(abs / 1_000_000).toFixed(abs >= 10_000_000 ? 0 : 1).replace(/\.0$/, '')}M`;
  }
  if (abs >= 1_000) {
    return `${sign}${currencyDisplay} ${(abs / 1_000).toFixed(abs >= 10_000 ? 0 : 1).replace(/\.0$/, '')}k`;
  }
  return `${sign}${currencyDisplay} ${Math.round(abs)}`;
}

/** Formats quantity with comma grouping and no redundant trailing zeros. */
export function formatQuantity(quantity: number): string {
  if (!Number.isFinite(quantity)) return '0';
  const isNegative = quantity < 0;
  const fixed = Math.abs(quantity).toFixed(3);
  const [whole, frac] = fixed.split('.');
  const trimmedFrac = frac.replace(/0+$/, '');
  const formattedWhole = addThousandsCommas(whole);
  return `${isNegative ? '-' : ''}${formattedWhole}${trimmedFrac ? `.${trimmedFrac}` : ''}`;
}

/** Computes signed percentage change using BigInt-safe scaling, or null if previous is 0. */
export function calculatePercentChange(currentPaisa: bigint, previousPaisa: bigint): number | null {
  if (previousPaisa <= 0n) return null;
  const delta = currentPaisa - previousPaisa;
  // Scale by 1000 for 1 decimal place precision without float overflow
  const scaled = (delta * 1000n) / previousPaisa;
  const pct = Number(scaled) / 10;
  return Number.isFinite(pct) ? pct : null;
}

/** Computes integer-safe percentage share of part over whole (0..100). */
export function calculateSharePercent(partPaisa: bigint, totalPaisa: bigint): number {
  if (totalPaisa <= 0n || partPaisa <= 0n) return 0;
  const scaled = (partPaisa * 1000n) / totalPaisa;
  const pct = Number(scaled) / 10;
  return Number.isFinite(pct) ? Math.min(100, Math.max(0, pct)) : 0;
}

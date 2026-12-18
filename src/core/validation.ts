import { isValidISODate, isValidTimeZone, parseFlexibleDateInput } from './dates';
import {
  calculateLineTotalPaisa,
  paisaToPkr,
  parsePriceToPaisa,
  parseQuantity,
} from './money';
import {
  NOTE_CATEGORIES,
  NOTE_PRIORITIES,
  type BackupPayload,
  type BusinessNote,
  type CurrencyDisplayOption,
  type DateFormatOption,
  type ISODateString,
  type NoteCategory,
  type NoteFormInput,
  type NotePriority,
  type SaleFormInput,
  type SaleRecord,
  type ShopSettingsInput,
  type ThemeOption,
} from './types';

export function cleanDisplayItemName(name: string): string {
  return name.trim().replace(/\s+/g, ' ');
}

export function normalizeItemName(name: string): string {
  return cleanDisplayItemName(name).toLowerCase();
}

export type SaleFieldErrors = {
  itemName?: string;
  quantity?: string;
  price?: string;
  date?: string;
  form?: string;
};

export type SaleValidationResult =
  | {
      ok: true;
      data: {
        itemName: string;
        itemNameNormalized: string;
        quantity: number;
        unitPricePaisa: number;
        totalPaisa: number;
        unitPricePkr: number;
        totalPkr: number;
        date: ISODateString;
      };
    }
  | { ok: false; errors: SaleFieldErrors };

/** Strictly validates all 4 required sale entry fields before persistence. */
export function validateSaleInput(input: SaleFormInput): SaleValidationResult {
  const errors: SaleFieldErrors = {};

  const rawName = typeof input.itemName === 'string' ? input.itemName : '';
  const cleanedName = cleanDisplayItemName(rawName);
  if (!cleanedName) {
    errors.itemName = 'Item name is required.';
  } else if (cleanedName.length > 160) {
    errors.itemName = 'Item name must be 160 characters or fewer.';
  }

  const parsedQty = parseQuantity(input.quantity);
  if (!parsedQty.ok) {
    errors.quantity = parsedQty.error;
  }

  const parsedPrice = parsePriceToPaisa(input.price);
  if (!parsedPrice.ok) {
    errors.price = parsedPrice.error;
  }

  const rawDate = typeof input.date === 'string' ? input.date.trim() : '';
  const parsedDate = isValidISODate(rawDate) ? rawDate : parseFlexibleDateInput(rawDate);
  if (!parsedDate) {
    errors.date = 'Enter a valid calendar date (e.g. 18-12-2026).';
  }

  if (Object.keys(errors).length > 0 || !parsedQty.ok || !parsedPrice.ok || !parsedDate) {
    return { ok: false, errors };
  }

  let totalPaisa: number;
  try {
    totalPaisa = calculateLineTotalPaisa(parsedQty.quantity, parsedPrice.paisa);
  } catch (err) {
    return {
      ok: false,
      errors: {
        form: err instanceof Error ? err.message : 'Calculated total is out of range.',
      },
    };
  }

  return {
    ok: true,
    data: {
      itemName: cleanedName,
      itemNameNormalized: normalizeItemName(cleanedName),
      quantity: parsedQty.quantity,
      unitPricePaisa: parsedPrice.paisa,
      totalPaisa,
      unitPricePkr: paisaToPkr(parsedPrice.paisa),
      totalPkr: paisaToPkr(totalPaisa),
      date: parsedDate,
    },
  };
}

export type NoteFieldErrors = {
  date?: string;
  title?: string;
  description?: string;
  category?: string;
  priority?: string;
};

export type NoteValidationResult =
  | {
      ok: true;
      data: {
        date: ISODateString;
        title: string;
        description: string;
        category: NoteCategory;
        priority?: NotePriority;
      };
    }
  | { ok: false; errors: NoteFieldErrors };

export function validateNoteInput(input: NoteFormInput): NoteValidationResult {
  const errors: NoteFieldErrors = {};

  const rawDate = typeof input.date === 'string' ? input.date.trim() : '';
  const parsedDate = isValidISODate(rawDate) ? rawDate : parseFlexibleDateInput(rawDate);
  if (!parsedDate) {
    errors.date = 'Enter a valid date.';
  }

  const title = typeof input.title === 'string' ? input.title.trim() : '';
  if (!title) {
    errors.title = 'Title is required.';
  } else if (title.length > 140) {
    errors.title = 'Title must be 140 characters or fewer.';
  }

  const description = typeof input.description === 'string' ? input.description.trim() : '';
  if (description.length > 4000) {
    errors.description = 'Description must be 4,000 characters or fewer.';
  }

  if (!NOTE_CATEGORIES.includes(input.category)) {
    errors.category = 'Select a valid category.';
  }

  const priority =
    input.priority && NOTE_PRIORITIES.includes(input.priority) ? input.priority : undefined;

  if (Object.keys(errors).length > 0 || !parsedDate) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    data: {
      date: parsedDate,
      title,
      description,
      category: input.category,
      priority,
    },
  };
}

const VALID_CURRENCIES: readonly CurrencyDisplayOption[] = ['Rs.', 'PKR'];
const VALID_DATE_FORMATS: readonly DateFormatOption[] = ['DD-MM-YYYY', 'DD/MM/YYYY', 'YYYY-MM-DD'];
const VALID_THEMES: readonly ThemeOption[] = ['dark', 'light', 'cafe', 'blueprint'];

export function validateSettingsInput(
  input: Partial<ShopSettingsInput>,
  fallback: ShopSettingsInput,
): { ok: true; data: ShopSettingsInput } | { ok: false; error: string } {
  const shopName =
    typeof input.shopName === 'string' ? input.shopName.trim().replace(/\s+/g, ' ') : fallback.shopName;
  if (!shopName) {
    return { ok: false, error: 'Shop name cannot be empty.' };
  }
  if (shopName.length > 80) {
    return { ok: false, error: 'Shop name must be 80 characters or fewer.' };
  }

  const currencyDisplay = input.currencyDisplay ?? fallback.currencyDisplay;
  if (!VALID_CURRENCIES.includes(currencyDisplay)) {
    return { ok: false, error: 'Invalid currency display option.' };
  }

  const dateFormat = input.dateFormat ?? fallback.dateFormat;
  if (!VALID_DATE_FORMATS.includes(dateFormat)) {
    return { ok: false, error: 'Invalid date format option.' };
  }

  const theme = input.theme ?? fallback.theme;
  if (!VALID_THEMES.includes(theme)) {
    return { ok: false, error: 'Invalid theme option.' };
  }

  const timezone = typeof input.timezone === 'string' ? input.timezone.trim() : fallback.timezone;
  if (!isValidTimeZone(timezone)) {
    return { ok: false, error: 'Select a valid IANA business timezone (e.g. Asia/Karachi).' };
  }

  return {
    ok: true,
    data: {
      shopName,
      currencyDisplay,
      dateFormat,
      theme,
      timezone,
    },
  };
}

function isValidIsoTimestamp(value: unknown): value is string {
  if (typeof value !== 'string' || value.length < 10) return false;
  return !Number.isNaN(Date.parse(value));
}

export interface BackupSummary {
  salesCount: number;
  notesCount: number;
  exportedAt: string;
  hasSettings: boolean;
}

export type BackupValidationResult =
  | { ok: true; data: BackupPayload; summary: BackupSummary }
  | { ok: false; errors: string[] };

/**
 * Strictly validates an imported JSON backup before any modification to IndexedDB.
 * Verifies every transaction ID is unique, fields are valid, and totalPaisa equals quantity * unitPricePaisa.
 */
export function validateBackupPayload(raw: unknown): BackupValidationResult {
  const errors: string[] = [];

  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, errors: ['Backup file must contain a JSON object.'] };
  }

  const obj = raw as Record<string, unknown>;

  if (obj.app !== 'karachi-smart-shop-manager') {
    errors.push('Unrecognized backup file format (missing Karachi Smart Shop Manager identifier).');
  }
  if (obj.schemaVersion !== 1) {
    errors.push(`Unsupported backup schema version: ${String(obj.schemaVersion ?? 'missing')}.`);
  }
  if (!isValidIsoTimestamp(obj.exportedAt)) {
    errors.push('Backup file is missing a valid export timestamp.');
  }
  if (!Array.isArray(obj.sales)) {
    errors.push('Backup file is missing a valid sales array.');
  }
  if (!Array.isArray(obj.notes)) {
    errors.push('Backup file is missing a valid notes array.');
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  const rawSales = obj.sales as unknown[];
  const rawNotes = obj.notes as unknown[];
  const validatedSales: SaleRecord[] = [];
  const validatedNotes: BusinessNote[] = [];
  const seenSaleIds = new Set<string>();
  const seenNoteIds = new Set<string>();

  for (let i = 0; i < rawSales.length; i++) {
    const entry = rawSales[i];
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
      errors.push(`Sale #${i + 1}: must be an object.`);
      if (errors.length >= 15) break;
      continue;
    }
    const s = entry as Record<string, unknown>;
    const id = typeof s.id === 'string' ? s.id.trim() : '';
    if (!id || id.length > 100) {
      errors.push(`Sale #${i + 1}: missing or invalid transaction ID.`);
      continue;
    }
    if (seenSaleIds.has(id)) {
      errors.push(`Sale #${i + 1}: duplicate transaction ID "${id}".`);
      continue;
    }
    seenSaleIds.add(id);

    const itemName = typeof s.itemName === 'string' ? cleanDisplayItemName(s.itemName) : '';
    if (!itemName || itemName.length > 160) {
      errors.push(`Sale "${id}": invalid or empty item name.`);
      continue;
    }

    const parsedQty = parseQuantity(s.quantity as number);
    if (!parsedQty.ok) {
      errors.push(`Sale "${id}": ${parsedQty.error}`);
      continue;
    }

    if (typeof s.unitPricePaisa !== 'number' || !Number.isSafeInteger(s.unitPricePaisa) || s.unitPricePaisa < 0) {
      errors.push(`Sale "${id}": unitPricePaisa must be a non-negative integer.`);
      continue;
    }

    let expectedTotal: number;
    try {
      expectedTotal = calculateLineTotalPaisa(parsedQty.quantity, s.unitPricePaisa);
    } catch {
      errors.push(`Sale "${id}": calculated total overflows safe range.`);
      continue;
    }

    if (typeof s.totalPaisa !== 'number' || !Number.isSafeInteger(s.totalPaisa) || s.totalPaisa !== expectedTotal) {
      errors.push(`Sale "${id}": stored total does not match quantity × unit price.`);
      continue;
    }

    if (!isValidISODate(s.date)) {
      errors.push(`Sale "${id}": invalid date "${String(s.date)}".`);
      continue;
    }

    if (!isValidIsoTimestamp(s.createdAt) || !isValidIsoTimestamp(s.updatedAt)) {
      errors.push(`Sale "${id}": invalid createdAt or updatedAt timestamp.`);
      continue;
    }

    validatedSales.push({
      id,
      itemName,
      itemNameNormalized: normalizeItemName(itemName),
      quantity: parsedQty.quantity,
      unitPricePaisa: s.unitPricePaisa,
      totalPaisa: expectedTotal,
      unitPricePkr: paisaToPkr(s.unitPricePaisa),
      totalPkr: paisaToPkr(expectedTotal),
      date: s.date,
      createdAt: s.createdAt,
      updatedAt: s.updatedAt,
    });
  }

  for (let i = 0; i < rawNotes.length; i++) {
    if (errors.length >= 15) break;
    const entry = rawNotes[i];
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
      errors.push(`Note #${i + 1}: must be an object.`);
      continue;
    }
    const n = entry as Record<string, unknown>;
    const id = typeof n.id === 'string' ? n.id.trim() : '';
    if (!id || id.length > 100) {
      errors.push(`Note #${i + 1}: missing or invalid note ID.`);
      continue;
    }
    if (seenNoteIds.has(id)) {
      errors.push(`Note #${i + 1}: duplicate note ID "${id}".`);
      continue;
    }
    seenNoteIds.add(id);

    const validated = validateNoteInput({
      date: String(n.date ?? ''),
      title: String(n.title ?? ''),
      description: String(n.description ?? ''),
      category: n.category as NoteCategory,
      priority: (n.priority ?? '') as NotePriority | '',
    });

    if (!validated.ok) {
      const firstErr = Object.values(validated.errors)[0] ?? 'invalid fields';
      errors.push(`Note "${id}": ${firstErr}`);
      continue;
    }

    if (!isValidIsoTimestamp(n.createdAt) || !isValidIsoTimestamp(n.updatedAt)) {
      errors.push(`Note "${id}": invalid timestamps.`);
      continue;
    }

    validatedNotes.push({
      id,
      date: validated.data.date,
      title: validated.data.title,
      description: validated.data.description,
      category: validated.data.category,
      ...(validated.data.priority ? { priority: validated.data.priority } : {}),
      createdAt: n.createdAt,
      updatedAt: n.updatedAt,
    });
  }

  let validatedSettings: ShopSettingsInput | undefined;
  if (obj.settings !== undefined) {
    if (!obj.settings || typeof obj.settings !== 'object' || Array.isArray(obj.settings)) {
      errors.push('Settings field in backup must be an object.');
    } else {
      const sObj = obj.settings as Partial<ShopSettingsInput>;
      const checked = validateSettingsInput(sObj, {
        shopName: 'Karachi Smart Shop',
        currencyDisplay: 'Rs.',
        dateFormat: 'DD-MM-YYYY',
        theme: 'dark',
        timezone: 'Asia/Karachi',
      });
      if (!checked.ok) {
        errors.push(`Settings: ${checked.error}`);
      } else {
        validatedSettings = checked.data;
      }
    }
  }

  if (errors.length > 0) {
    if (rawSales.length > 15 && errors.length >= 15) {
      errors.push('Additional validation errors were omitted.');
    }
    return { ok: false, errors };
  }

  return {
    ok: true,
    data: {
      app: 'karachi-smart-shop-manager',
      schemaVersion: 1,
      exportedAt: obj.exportedAt as string,
      sales: validatedSales,
      notes: validatedNotes,
      ...(validatedSettings ? { settings: validatedSettings } : {}),
    },
    summary: {
      salesCount: validatedSales.length,
      notesCount: validatedNotes.length,
      exportedAt: obj.exportedAt as string,
      hasSettings: Boolean(validatedSettings),
    },
  };
}

function randomShortToken(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID().replace(/-/g, '').slice(0, 8).toUpperCase();
  }
  const bytes = new Uint8Array(4);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
  }
  return Math.floor(Math.random() * 0xffffffff)
    .toString(16)
    .padStart(8, '0')
    .toUpperCase();
}

export function generateTransactionId(isoDate: ISODateString): string {
  const compactDate = isoDate.replace(/-/g, '');
  return `TXN-${compactDate}-${randomShortToken()}`;
}

export function generateNoteId(isoDate: ISODateString): string {
  const compactDate = isoDate.replace(/-/g, '');
  return `NOTE-${compactDate}-${randomShortToken()}`;
}

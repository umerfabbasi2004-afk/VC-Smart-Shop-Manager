import { DEFAULT_TIMEZONE } from '../core/dates';
import type {
  BusinessNote,
  NoteFormInput,
  RestoreMode,
  RestoreResult,
  SaleFormInput,
  SaleRecord,
  ShopSettings,
  ShopSettingsInput,
} from '../core/types';
import {
  generateNoteId,
  generateTransactionId,
  validateBackupPayload,
  validateNoteInput,
  validateSaleInput,
  validateSettingsInput,
} from '../core/validation';
import { db, type ShopDatabase } from './database';

export const DEFAULT_SETTINGS_INPUT: ShopSettingsInput = {
  shopName: 'Karachi Smart Shop',
  currencyDisplay: 'Rs.',
  dateFormat: 'DD-MM-YYYY',
  theme: 'dark',
  timezone: DEFAULT_TIMEZONE,
};

export function makeDefaultSettings(): ShopSettings {
  return {
    id: 'default',
    ...DEFAULT_SETTINGS_INPUT,
    updatedAt: new Date(0).toISOString(),
  };
}

export class ValidationError extends Error {
  readonly fields: Record<string, string | undefined>;
  constructor(message: string, fields: Record<string, string | undefined> = {}) {
    super(message);
    this.name = 'ValidationError';
    this.fields = fields;
  }
}

/**
 * Validates and persists a new sale inside a Dexie read-write transaction.
 * Resolves only after the record is committed to IndexedDB.
 */
export async function createSale(
  input: SaleFormInput,
  database: ShopDatabase = db,
): Promise<SaleRecord> {
  const checked = validateSaleInput(input);
  if (!checked.ok) {
    const first = Object.values(checked.errors).find(Boolean) ?? 'Invalid sale data.';
    throw new ValidationError(first, checked.errors);
  }

  return database.transaction('rw', database.sales, async () => {
    let id = generateTransactionId(checked.data.date);
    let attempts = 0;
    while ((await database.sales.get(id)) !== undefined) {
      attempts += 1;
      if (attempts > 10) {
        throw new Error('Could not generate a unique transaction ID. Please try again.');
      }
      id = generateTransactionId(checked.data.date);
    }

    const now = new Date().toISOString();
    const record: SaleRecord = {
      id,
      itemName: checked.data.itemName,
      itemNameNormalized: checked.data.itemNameNormalized,
      quantity: checked.data.quantity,
      unitPricePaisa: checked.data.unitPricePaisa,
      totalPaisa: checked.data.totalPaisa,
      unitPricePkr: checked.data.unitPricePkr,
      totalPkr: checked.data.totalPkr,
      date: checked.data.date,
      createdAt: now,
      updatedAt: now,
    };

    await database.sales.add(record);
    return record;
  });
}

/**
 * Updates an existing sale while strictly preserving its transaction ID and creation timestamp.
 */
export async function updateSale(
  id: string,
  input: SaleFormInput,
  database: ShopDatabase = db,
): Promise<SaleRecord> {
  const checked = validateSaleInput(input);
  if (!checked.ok) {
    const first = Object.values(checked.errors).find(Boolean) ?? 'Invalid sale data.';
    throw new ValidationError(first, checked.errors);
  }

  return database.transaction('rw', database.sales, async () => {
    const existing = await database.sales.get(id);
    if (!existing) {
      throw new Error(`Transaction "${id}" was not found.`);
    }

    const updated: SaleRecord = {
      id: existing.id,
      itemName: checked.data.itemName,
      itemNameNormalized: checked.data.itemNameNormalized,
      quantity: checked.data.quantity,
      unitPricePaisa: checked.data.unitPricePaisa,
      totalPaisa: checked.data.totalPaisa,
      unitPricePkr: checked.data.unitPricePkr,
      totalPkr: checked.data.totalPkr,
      date: checked.data.date,
      createdAt: existing.createdAt,
      updatedAt: new Date().toISOString(),
    };

    await database.sales.put(updated);
    return updated;
  });
}

/** Deletes a single transaction by ID inside a read-write transaction. */
export async function deleteSale(id: string, database: ShopDatabase = db): Promise<void> {
  await database.transaction('rw', database.sales, async () => {
    const existing = await database.sales.get(id);
    if (!existing) {
      throw new Error(`Transaction "${id}" was not found.`);
    }
    await database.sales.delete(id);
  });
}

export async function getSaleById(
  id: string,
  database: ShopDatabase = db,
): Promise<SaleRecord | undefined> {
  return database.sales.get(id);
}

export async function listAllSales(database: ShopDatabase = db): Promise<SaleRecord[]> {
  return database.sales.toArray();
}

export async function createNote(
  input: NoteFormInput,
  database: ShopDatabase = db,
): Promise<BusinessNote> {
  const checked = validateNoteInput(input);
  if (!checked.ok) {
    const first = Object.values(checked.errors).find(Boolean) ?? 'Invalid note data.';
    throw new ValidationError(first, checked.errors);
  }

  return database.transaction('rw', database.notes, async () => {
    let id = generateNoteId(checked.data.date);
    let attempts = 0;
    while ((await database.notes.get(id)) !== undefined) {
      attempts += 1;
      if (attempts > 10) {
        throw new Error('Could not generate a unique note ID.');
      }
      id = generateNoteId(checked.data.date);
    }

    const now = new Date().toISOString();
    const note: BusinessNote = {
      id,
      date: checked.data.date,
      title: checked.data.title,
      description: checked.data.description,
      category: checked.data.category,
      ...(checked.data.priority ? { priority: checked.data.priority } : {}),
      createdAt: now,
      updatedAt: now,
    };

    await database.notes.add(note);
    return note;
  });
}

export async function updateNote(
  id: string,
  input: NoteFormInput,
  database: ShopDatabase = db,
): Promise<BusinessNote> {
  const checked = validateNoteInput(input);
  if (!checked.ok) {
    const first = Object.values(checked.errors).find(Boolean) ?? 'Invalid note data.';
    throw new ValidationError(first, checked.errors);
  }

  return database.transaction('rw', database.notes, async () => {
    const existing = await database.notes.get(id);
    if (!existing) {
      throw new Error(`Note "${id}" was not found.`);
    }

    const updated: BusinessNote = {
      id: existing.id,
      date: checked.data.date,
      title: checked.data.title,
      description: checked.data.description,
      category: checked.data.category,
      ...(checked.data.priority ? { priority: checked.data.priority } : {}),
      createdAt: existing.createdAt,
      updatedAt: new Date().toISOString(),
    };

    await database.notes.put(updated);
    return updated;
  });
}

export async function deleteNote(id: string, database: ShopDatabase = db): Promise<void> {
  await database.transaction('rw', database.notes, async () => {
    const existing = await database.notes.get(id);
    if (!existing) {
      throw new Error(`Note "${id}" was not found.`);
    }
    await database.notes.delete(id);
  });
}

export async function listAllNotes(database: ShopDatabase = db): Promise<BusinessNote[]> {
  return database.notes.toArray();
}

export async function getSettings(database: ShopDatabase = db): Promise<ShopSettings> {
  const saved = await database.settings.get('default');
  if (!saved) return makeDefaultSettings();
  return saved;
}

/**
 * Updates persisted display settings without touching sales or notes records.
 */
export async function saveSettings(
  partial: Partial<ShopSettingsInput>,
  database: ShopDatabase = db,
): Promise<ShopSettings> {
  return database.transaction('rw', database.settings, async () => {
    const current = (await database.settings.get('default')) ?? makeDefaultSettings();
    const checked = validateSettingsInput(partial, {
      shopName: current.shopName,
      currencyDisplay: current.currencyDisplay,
      dateFormat: current.dateFormat,
      theme: current.theme,
      timezone: current.timezone,
    });
    if (!checked.ok) {
      throw new ValidationError(checked.error);
    }

    const next: ShopSettings = {
      id: 'default',
      ...checked.data,
      updatedAt: new Date().toISOString(),
    };

    await database.settings.put(next);
    return next;
  });
}

/**
 * Atomically restores a validated JSON backup into IndexedDB.
 * - "merge": inserts only records whose ID does not already exist; never overwrites existing records.
 * - "replace": clears sales and notes and writes the backup snapshot; must only be invoked after explicit user confirmation.
 */
export async function restoreBackup(
  rawPayload: unknown,
  mode: RestoreMode,
  database: ShopDatabase = db,
  options: { applySettingsOnMerge?: boolean } = {},
): Promise<RestoreResult> {
  const checked = validateBackupPayload(rawPayload);
  if (!checked.ok) {
    throw new ValidationError(`Backup validation failed: ${checked.errors[0]}`);
  }

  const payload = checked.data;

  return database.transaction('rw', database.sales, database.notes, database.settings, async () => {
    let salesAdded = 0;
    let salesSkipped = 0;
    let notesAdded = 0;
    let notesSkipped = 0;
    let settingsUpdated = false;

    if (mode === 'replace') {
      await database.sales.clear();
      await database.notes.clear();
      if (payload.sales.length > 0) {
        await database.sales.bulkAdd(payload.sales);
      }
      if (payload.notes.length > 0) {
        await database.notes.bulkAdd(payload.notes);
      }
      salesAdded = payload.sales.length;
      notesAdded = payload.notes.length;

      if (payload.settings) {
        await database.settings.put({
          id: 'default',
          ...payload.settings,
          updatedAt: new Date().toISOString(),
        });
        settingsUpdated = true;
      }
    } else {
      const existingSaleIds = new Set(await database.sales.toCollection().primaryKeys());
      const existingNoteIds = new Set(await database.notes.toCollection().primaryKeys());

      const newSales: SaleRecord[] = [];
      for (const s of payload.sales) {
        if (existingSaleIds.has(s.id)) {
          salesSkipped += 1;
        } else {
          newSales.push(s);
        }
      }

      const newNotes: BusinessNote[] = [];
      for (const n of payload.notes) {
        if (existingNoteIds.has(n.id)) {
          notesSkipped += 1;
        } else {
          newNotes.push(n);
        }
      }

      if (newSales.length > 0) {
        await database.sales.bulkAdd(newSales);
      }
      if (newNotes.length > 0) {
        await database.notes.bulkAdd(newNotes);
      }
      salesAdded = newSales.length;
      notesAdded = newNotes.length;

      if (options.applySettingsOnMerge && payload.settings) {
        await database.settings.put({
          id: 'default',
          ...payload.settings,
          updatedAt: new Date().toISOString(),
        });
        settingsUpdated = true;
      }
    }

    return { salesAdded, salesSkipped, notesAdded, notesSkipped, settingsUpdated };
  });
}

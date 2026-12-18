import Dexie, { type EntityTable } from 'dexie';
import type { BusinessNote, SaleRecord, ShopSettings } from '../core/types';

export const DEFAULT_DB_NAME = 'KarachiSmartShopManagerDB';

export class ShopDatabase extends Dexie {
  sales!: EntityTable<SaleRecord, 'id'>;
  notes!: EntityTable<BusinessNote, 'id'>;
  settings!: EntityTable<ShopSettings, 'id'>;

  constructor(name: string = DEFAULT_DB_NAME) {
    super(name);
    this.version(1).stores({
      sales: 'id, date, itemNameNormalized, createdAt, updatedAt',
      notes: 'id, date, category, priority, createdAt, updatedAt',
      settings: 'id',
    });
  }
}

export function createShopDatabase(name: string = DEFAULT_DB_NAME): ShopDatabase {
  return new ShopDatabase(name);
}

export const db = createShopDatabase(DEFAULT_DB_NAME);

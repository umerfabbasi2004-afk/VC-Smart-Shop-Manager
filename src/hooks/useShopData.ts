import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/database';
import { makeDefaultSettings } from '../db/repository';
import { applyThemeToDocument } from '../core/themes';
import type { BusinessNote, SaleRecord, ShopSettings } from '../core/types';

export interface ShopDataState {
  sales: SaleRecord[];
  notes: BusinessNote[];
  settings: ShopSettings;
  isLoading: boolean;
  error: string | null;
}

const DEFAULT_SETTINGS = makeDefaultSettings();

export function useShopData(): ShopDataState {
  const [error, setError] = useState<string | null>(null);

  const sales = useLiveQuery(async () => {
    try {
      const rows = await db.sales.toArray();
      return rows;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to read sales from local storage.');
      return [] as SaleRecord[];
    }
  }, []);

  const notes = useLiveQuery(async () => {
    try {
      const rows = await db.notes.toArray();
      return rows;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to read notes from local storage.');
      return [] as BusinessNote[];
    }
  }, []);

  const settingsRecord = useLiveQuery(async () => {
    try {
      const row = await db.settings.get('default');
      return row ?? DEFAULT_SETTINGS;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to read settings from local storage.');
      return DEFAULT_SETTINGS;
    }
  }, []);

  // Sync theme to documentElement and localStorage so reloads apply immediately without flash.
  const activeTheme = settingsRecord?.theme;
  useEffect(() => {
    if (!activeTheme) return;
    applyThemeToDocument(activeTheme);
  }, [activeTheme]);

  // Keep browser tab title aligned with shop name.
  const activeShopName = settingsRecord?.shopName;
  useEffect(() => {
    if (!activeShopName) return;
    document.title =
      activeShopName === 'Karachi Smart Shop'
        ? 'Karachi Smart Shop Manager'
        : `${activeShopName} — Smart Shop Manager`;
  }, [activeShopName]);

  const isLoading = sales === undefined || notes === undefined || settingsRecord === undefined;

  return {
    sales: sales ?? [],
    notes: notes ?? [],
    settings: settingsRecord ?? DEFAULT_SETTINGS,
    isLoading,
    error,
  };
}

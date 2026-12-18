import 'fake-indexeddb/auto';
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildBackupJson } from '../src/core/export';
import { getNextTheme, isThemeOption, THEME_OPTIONS } from '../src/core/themes';
import { validateSettingsInput } from '../src/core/validation';
import { createShopDatabase } from '../src/db/database';
import {
  createNote,
  createSale,
  deleteNote,
  deleteSale,
  getSaleById,
  getSettings,
  listAllNotes,
  listAllSales,
  restoreBackup,
  saveSettings,
  updateNote,
  updateSale,
} from '../src/db/repository';

let seq = 0;
function freshDbName(label: string): string {
  seq += 1;
  return `kssm-test-${label}-${Date.now()}-${seq}`;
}

describe('IndexedDB Dexie repository operations', () => {
  it('creates, persists across reopen, edits preserving ID, and deletes sales safely', async () => {
    const dbName = freshDbName('crud');
    const db1 = createShopDatabase(dbName);

    const created = await createSale(
      { itemName: 'Rice', quantity: '5', price: '250', date: '18-12-2026' },
      db1,
    );
    assert.ok(created.id.startsWith('TXN-20261218-'));
    assert.equal(created.totalPaisa, 125000);
    assert.equal(created.totalPkr, 1250);

    // Second sale with renamed item does not alter first sale
    const second = await createSale(
      { itemName: 'Basmati Rice', quantity: '2', price: '320.50', date: '18-12-2026' },
      db1,
    );
    assert.notEqual(created.id, second.id);
    const firstReloaded = await getSaleById(created.id, db1);
    assert.equal(firstReloaded?.itemName, 'Rice');

    // Close and reopen simulating browser refresh/restart
    db1.close();
    const db2 = createShopDatabase(dbName);
    const persisted = await listAllSales(db2);
    assert.equal(persisted.length, 2);

    // Edit preserves ID and createdAt, updates total
    const edited = await updateSale(
      created.id,
      { itemName: 'Super Rice', quantity: '6', price: '250', date: '17-12-2026' },
      db2,
    );
    assert.equal(edited.id, created.id);
    assert.equal(edited.createdAt, created.createdAt);
    assert.equal(edited.totalPaisa, 150000);
    assert.equal(edited.date, '2026-12-17');

    // Delete single record
    await deleteSale(second.id, db2);
    const remaining = await listAllSales(db2);
    assert.equal(remaining.length, 1);
    assert.equal(remaining[0].id, created.id);

    // Deleting missing record fails explicitly
    await assert.rejects(() => deleteSale('TXN-DOES-NOT-EXIST', db2));

    await db2.delete();
  });

  it('rejects invalid sales without writing anything to IndexedDB', async () => {
    const db = createShopDatabase(freshDbName('invalid'));
    await assert.rejects(() =>
      createSale({ itemName: '', quantity: '1', price: '100', date: '2026-12-18' }, db),
    );
    await assert.rejects(() =>
      createSale({ itemName: 'Rice', quantity: '0', price: '100', date: '2026-12-18' }, db),
    );
    await assert.rejects(() =>
      createSale({ itemName: 'Rice', quantity: '1', price: '-10', date: '2026-12-18' }, db),
    );
    await assert.rejects(() =>
      createSale({ itemName: 'Rice', quantity: '1', price: '100', date: '31-02-2026' }, db),
    );
    assert.equal((await listAllSales(db)).length, 0);
    await db.delete();
  });

  it('keeps business notes separate and ensures settings never alter stored sales', async () => {
    const db = createShopDatabase(freshDbName('notes-settings'));
    const sale = await createSale(
      { itemName: 'Sugar', quantity: '3', price: '150.25', date: '2026-12-18' },
      db,
    );
    const note = await createNote(
      {
        date: '2026-12-18',
        title: 'Call wholesaler',
        description: 'Confirm next week sugar rate.',
        category: 'Operational Reminder',
        priority: 'High',
      },
      db,
    );
    await updateNote(
      note.id,
      {
        date: '2026-12-19',
        title: 'Call wholesaler (updated)',
        description: 'Ask for 50kg sack discount.',
        category: 'Operational Reminder',
        priority: 'Medium',
      },
      db,
    );
    assert.equal((await listAllNotes(db)).length, 1);
    assert.equal((await listAllSales(db)).length, 1);

    await saveSettings(
      { shopName: 'Clifton Mart', currencyDisplay: 'PKR', dateFormat: 'YYYY-MM-DD', theme: 'light' },
      db,
    );
    const updatedSettings = await getSettings(db);
    assert.equal(updatedSettings.shopName, 'Clifton Mart');
    assert.equal(updatedSettings.theme, 'light');

    const saleAfter = await getSaleById(sale.id, db);
    assert.deepEqual(saleAfter, sale);

    await deleteNote(note.id, db);
    assert.equal((await listAllNotes(db)).length, 0);
    assert.equal((await listAllSales(db)).length, 1);
    await db.delete();
  });

  it('exports and restores backups in merge and replace modes, rejecting tampered files atomically', async () => {
    const sourceDb = createShopDatabase(freshDbName('backup-src'));
    const s1 = await createSale(
      { itemName: 'Rice', quantity: '2', price: '250', date: '2026-12-18' },
      sourceDb,
    );
    const s2 = await createSale(
      { itemName: 'Tea', quantity: '1', price: '500', date: '2026-12-17' },
      sourceDb,
    );
    await createNote(
      { date: '2026-12-18', title: 'Restock', description: 'Buy tea', category: 'Pending Activity' },
      sourceDb,
    );
    const settings = await getSettings(sourceDb);
    const jsonText = buildBackupJson(
      await listAllSales(sourceDb),
      await listAllNotes(sourceDb),
      settings,
    );
    const parsedBackup = JSON.parse(jsonText);

    // Target DB has one conflicting ID (modified locally) and one unique local record
    const targetDb = createShopDatabase(freshDbName('backup-dst'));
    await targetDb.sales.add({ ...s1, itemName: 'Local Modified Rice' });
    const localOnly = await createSale(
      { itemName: 'Milk', quantity: '1', price: '220', date: '2026-12-18' },
      targetDb,
    );

    // Merge must NOT overwrite existing s1 or delete localOnly
    const mergeResult = await restoreBackup(parsedBackup, 'merge', targetDb);
    assert.equal(mergeResult.salesAdded, 1); // s2
    assert.equal(mergeResult.salesSkipped, 1); // s1
    assert.equal(mergeResult.notesAdded, 1);
    assert.equal((await getSaleById(s1.id, targetDb))?.itemName, 'Local Modified Rice');
    assert.ok(await getSaleById(s2.id, targetDb));
    assert.ok(await getSaleById(localOnly.id, targetDb));

    // Tampered backup must fail without altering targetDb
    const tampered = structuredClone(parsedBackup);
    tampered.sales[0].totalPaisa = 1;
    await assert.rejects(() => restoreBackup(tampered, 'replace', targetDb));
    assert.equal((await listAllSales(targetDb)).length, 3);

    // Replace clears targetDb and restores exact backup snapshot
    const replaceResult = await restoreBackup(parsedBackup, 'replace', targetDb);
    assert.equal(replaceResult.salesAdded, 2);
    assert.equal((await listAllSales(targetDb)).length, 2);
    assert.equal((await getSaleById(s1.id, targetDb))?.itemName, 'Rice');
    assert.equal(await getSaleById(localOnly.id, targetDb), undefined);

    await sourceDb.delete();
    await targetDb.delete();
  });

  it('validates, cycles, persists, and backs up all four themes including cafe and blueprint', async () => {
    assert.deepEqual([...THEME_OPTIONS], ['dark', 'light', 'cafe', 'blueprint']);
    assert.equal(isThemeOption('cafe'), true);
    assert.equal(isThemeOption('blueprint'), true);
    assert.equal(isThemeOption('neon'), false);
    assert.equal(getNextTheme('dark'), 'light');
    assert.equal(getNextTheme('light'), 'cafe');
    assert.equal(getNextTheme('cafe'), 'blueprint');
    assert.equal(getNextTheme('blueprint'), 'dark');

    const fallback = {
      shopName: 'Karachi Smart Shop',
      currencyDisplay: 'Rs.' as const,
      dateFormat: 'DD-MM-YYYY' as const,
      theme: 'dark' as const,
      timezone: 'Asia/Karachi',
    };
    for (const theme of THEME_OPTIONS) {
      const checked = validateSettingsInput({ theme }, fallback);
      assert.equal(checked.ok, true);
      if (checked.ok) assert.equal(checked.data.theme, theme);
    }
    const invalid = validateSettingsInput({ theme: 'neon' as never }, fallback);
    assert.equal(invalid.ok, false);

    const dbName = freshDbName('themes');
    const db1 = createShopDatabase(dbName);
    const sale = await createSale(
      { itemName: 'Chai Patti', quantity: '2', price: '450', date: '2026-12-18' },
      db1,
    );

    await saveSettings({ theme: 'cafe' }, db1);
    db1.close();

    const db2 = createShopDatabase(dbName);
    assert.equal((await getSettings(db2)).theme, 'cafe');
    assert.deepEqual(await getSaleById(sale.id, db2), sale);

    const cafeBackup = JSON.parse(
      buildBackupJson(await listAllSales(db2), await listAllNotes(db2), await getSettings(db2)),
    );

    await saveSettings({ theme: 'blueprint' }, db2);
    assert.equal((await getSettings(db2)).theme, 'blueprint');
    const blueprintBackup = JSON.parse(
      buildBackupJson(await listAllSales(db2), await listAllNotes(db2), await getSettings(db2)),
    );

    // Reject unknown theme inside backup
    const badBackup = structuredClone(cafeBackup);
    badBackup.settings.theme = 'neon';
    await assert.rejects(() => restoreBackup(badBackup, 'replace', db2));
    assert.equal((await getSettings(db2)).theme, 'blueprint');

    // Restore cafe and blueprint cleanly without altering stored sales
    await restoreBackup(cafeBackup, 'replace', db2);
    assert.equal((await getSettings(db2)).theme, 'cafe');
    assert.deepEqual(await getSaleById(sale.id, db2), sale);

    const targetDb = createShopDatabase(freshDbName('themes-restore'));
    await restoreBackup(blueprintBackup, 'replace', targetDb);
    assert.equal((await getSettings(targetDb)).theme, 'blueprint');
    assert.deepEqual(await getSaleById(sale.id, targetDb), sale);

    await db2.delete();
    await targetDb.delete();
  });
});

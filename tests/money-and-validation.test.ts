import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  calculateLineTotalPaisa,
  calculatePercentChange,
  dividePaisaRound,
  formatCurrency,
  formatQuantity,
  paisaToInputString,
  parsePriceToPaisa,
  parseQuantity,
} from '../src/core/money';
import { escapeCsvCell } from '../src/core/export';
import { validateBackupPayload, validateNoteInput, validateSaleInput } from '../src/core/validation';

describe('Monetary parsing and exact paisa arithmetic', () => {
  it('parses valid PKR prices into exact integer paisa without float drift', () => {
    assert.deepEqual(parsePriceToPaisa('0'), { ok: true, paisa: 0 });
    assert.deepEqual(parsePriceToPaisa('250'), { ok: true, paisa: 25000 });
    assert.deepEqual(parsePriceToPaisa('19.99'), { ok: true, paisa: 1999 });
    assert.deepEqual(parsePriceToPaisa('1.15'), { ok: true, paisa: 115 });
    assert.deepEqual(parsePriceToPaisa('12.5'), { ok: true, paisa: 1250 });
    assert.deepEqual(parsePriceToPaisa('.05'), { ok: true, paisa: 5 });
    assert.deepEqual(parsePriceToPaisa('  1250.75 '), { ok: true, paisa: 125075 });
    assert.deepEqual(parsePriceToPaisa(19.99), { ok: true, paisa: 1999 });
  });

  it('rejects empty, negative, non-finite, or over-precision prices', () => {
    for (const bad of ['', '   ', '-1', '-0.01', 'abc', '12.345', '1,250', '10e2', NaN, Infinity, -Infinity, null, undefined]) {
      const res = parsePriceToPaisa(bad as string);
      assert.equal(res.ok, false, `Expected price "${String(bad)}" to be rejected`);
    }
  });

  it('parses valid quantities and rejects zero, negative, and invalid quantities', () => {
    const q5 = parseQuantity('5');
    assert.equal(q5.ok, true);
    if (q5.ok) {
      assert.equal(q5.quantity, 5);
      assert.equal(q5.milli, 5000n);
    }

    const qFrac = parseQuantity('1.25');
    assert.equal(qFrac.ok, true);
    if (qFrac.ok) {
      assert.equal(qFrac.quantity, 1.25);
      assert.equal(qFrac.milli, 1250n);
    }

    for (const bad of ['', '0', '0.000', '-2', '1.2345', 'xyz', NaN, Infinity, -Infinity, null, undefined]) {
      const res = parseQuantity(bad as string);
      assert.equal(res.ok, false, `Expected quantity "${String(bad)}" to be rejected`);
    }
  });

  it('calculates exact line totals including the spec example and decimal edge cases', () => {
    // Spec example: 5 x Rs. 250 = Rs. 1,250 (125,000 paisa)
    assert.equal(calculateLineTotalPaisa(5, 25000), 125000);
    // Classic JS float traps
    assert.equal(calculateLineTotalPaisa(3, 1999), 5997);
    assert.equal(calculateLineTotalPaisa(100, 115), 11500);
    assert.equal(calculateLineTotalPaisa(0.1, 20), 2);
    assert.equal(calculateLineTotalPaisa(2.5, 35050), 87625);
    // Half-up rounding: 0.5 * 1 paisa = 0.5 -> 1 paisa
    assert.equal(calculateLineTotalPaisa(0.5, 1), 1);
    // Zero price (e.g. complimentary replacement) allowed
    assert.equal(calculateLineTotalPaisa(3, 0), 0);
    // Large financial value: 10,000 * Rs. 125,000 = Rs. 1,250,000,000
    assert.equal(calculateLineTotalPaisa(10000, 12500000), 125000000000);
  });

  it('formats PKR currency using standard comma grouping and handles BigInt totals', () => {
    assert.equal(formatCurrency(0), 'Rs. 0');
    assert.equal(formatCurrency(125000), 'Rs. 1,250');
    assert.equal(formatCurrency(2500000), 'Rs. 25,000');
    assert.equal(formatCurrency(15000000), 'Rs. 150,000');
    assert.equal(formatCurrency(125000000), 'Rs. 1,250,000');
    assert.equal(formatCurrency(125050), 'Rs. 1,250.50');
    assert.equal(formatCurrency(125005), 'Rs. 1,250.05');
    assert.equal(formatCurrency(125000, 'PKR'), 'PKR 1,250');
    assert.equal(formatCurrency(-50000), '-Rs. 500');
    assert.equal(formatCurrency(50000, 'Rs.', { showPlusSign: true }), '+Rs. 500');
    assert.equal(formatCurrency(99_999_999_999_999_99n), 'Rs. 99,999,999,999,999.99');
    assert.equal(formatCurrency(Number.NaN), 'Rs. 0');
  });

  it('divides paisa with half-up rounding and computes percentages safely', () => {
    assert.equal(dividePaisaRound(100n, 3), 33n);
    assert.equal(dividePaisaRound(200n, 3), 67n);
    assert.equal(dividePaisaRound(100n, 0), 0n);
    assert.equal(calculatePercentChange(15000n, 10000n), 50);
    assert.equal(calculatePercentChange(5000n, 10000n), -50);
    assert.equal(calculatePercentChange(10000n, 0n), null);
    assert.equal(paisaToInputString(125000), '1250');
    assert.equal(paisaToInputString(125050), '1250.50');
    assert.equal(paisaToInputString(125005n), '1250.05');
    assert.equal(formatQuantity(2.5), '2.5');
    assert.equal(formatQuantity(1000), '1,000');
  });
});

describe('Sale, note, and backup validation', () => {
  it('validates complete sale inputs and rejects invalid entries', () => {
    const ok = validateSaleInput({
      itemName: '  Basmati   Rice ',
      quantity: '5',
      price: '250',
      date: '18-12-2026',
    });
    assert.equal(ok.ok, true);
    if (ok.ok) {
      assert.equal(ok.data.itemName, 'Basmati Rice');
      assert.equal(ok.data.itemNameNormalized, 'basmati rice');
      assert.equal(ok.data.totalPaisa, 125000);
      assert.equal(ok.data.date, '2026-12-18');
    }

    const empty = validateSaleInput({ itemName: '', quantity: '', price: '', date: '' });
    assert.equal(empty.ok, false);
    if (!empty.ok) {
      assert.ok(empty.errors.itemName);
      assert.ok(empty.errors.quantity);
      assert.ok(empty.errors.price);
      assert.ok(empty.errors.date);
    }

    const badDate = validateSaleInput({
      itemName: 'Sugar',
      quantity: '1',
      price: '150',
      date: '29-02-2026',
    });
    assert.equal(badDate.ok, false);

    const leapDate = validateSaleInput({
      itemName: 'Sugar',
      quantity: '1',
      price: '150',
      date: '29-02-2024',
    });
    assert.equal(leapDate.ok, true);
  });

  it('validates business note input', () => {
    const ok = validateNoteInput({
      date: '18-12-2026',
      title: 'Order tea',
      description: '20 packs from Jodia Bazar',
      category: 'Pending Activity',
      priority: 'High',
    });
    assert.equal(ok.ok, true);

    const bad = validateNoteInput({
      date: '31-02-2026',
      title: '   ',
      description: '',
      category: 'Pending Activity',
    });
    assert.equal(bad.ok, false);
  });

  it('rejects tampered or malformed JSON backup payloads', () => {
    const valid = {
      app: 'karachi-smart-shop-manager',
      schemaVersion: 1,
      exportedAt: '2026-12-18T10:00:00.000Z',
      sales: [
        {
          id: 'TXN-20261218-AABBCCDD',
          itemName: 'Rice',
          itemNameNormalized: 'rice',
          quantity: 5,
          unitPricePaisa: 25000,
          totalPaisa: 125000,
          unitPricePkr: 250,
          totalPkr: 1250,
          date: '2026-12-18',
          createdAt: '2026-12-18T10:00:00.000Z',
          updatedAt: '2026-12-18T10:00:00.000Z',
        },
      ],
      notes: [],
    };
    assert.equal(validateBackupPayload(valid).ok, true);

    // Tampered totalPaisa
    const tampered = structuredClone(valid);
    tampered.sales[0].totalPaisa = 999999;
    assert.equal(validateBackupPayload(tampered).ok, false);

    // Duplicate IDs
    const dup = structuredClone(valid);
    dup.sales.push(structuredClone(valid.sales[0]));
    assert.equal(validateBackupPayload(dup).ok, false);

    // Wrong app identifier
    assert.equal(validateBackupPayload({ ...valid, app: 'other' }).ok, false);
    assert.equal(validateBackupPayload([]).ok, false);
    assert.equal(validateBackupPayload(null).ok, false);
  });

  it('neutralizes CSV formula injection and quotes RFC 4180 cells', () => {
    assert.equal(escapeCsvCell('Rice, 5kg'), '"Rice, 5kg"');
    assert.equal(escapeCsvCell('=SUM(A1:A10)'), "'=SUM(A1:A10)");
    assert.equal(escapeCsvCell('+1234'), "'+1234");
    assert.equal(escapeCsvCell('-1234'), "'-1234");
    assert.equal(escapeCsvCell('@cmd'), "'@cmd");
    assert.equal(escapeCsvCell('Tea "Gold"'), '"Tea ""Gold"""');
  });
});

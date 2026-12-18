import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  addDays,
  DEFAULT_TIMEZONE,
  diffDays,
  formatDisplayDate,
  getMonthRange,
  getQuickDateRange,
  getTodayInTimeZone,
  getWeekRangeMonday,
  isValidISODate,
  parseFlexibleDateInput,
  shiftYearMonth,
} from '../src/core/dates';

describe('Asia/Karachi timezone and calendar date handling', () => {
  it('resolves records right around midnight in Karachi (UTC+5)', () => {
    // 18:59:59 UTC == 23:59:59 PKT (same day in Karachi)
    const beforeMidnight = new Date('2026-12-18T18:59:59.000Z');
    assert.equal(getTodayInTimeZone(beforeMidnight, DEFAULT_TIMEZONE), '2026-12-18');

    // 19:00:00 UTC == 00:00:00 PKT (next day in Karachi)
    const atMidnight = new Date('2026-12-18T19:00:00.000Z');
    assert.equal(getTodayInTimeZone(atMidnight, DEFAULT_TIMEZONE), '2026-12-19');

    // New Year rollover in Karachi
    assert.equal(
      getTodayInTimeZone(new Date('2026-12-31T18:59:59.000Z'), DEFAULT_TIMEZONE),
      '2026-12-31',
    );
    assert.equal(
      getTodayInTimeZone(new Date('2026-12-31T19:00:00.000Z'), DEFAULT_TIMEZONE),
      '2027-01-01',
    );
  });

  it('formats and parses DD-MM-YYYY, DD/MM/YYYY, and YYYY-MM-DD consistently', () => {
    assert.equal(formatDisplayDate('2026-12-18', 'DD-MM-YYYY'), '18-12-2026');
    assert.equal(formatDisplayDate('2026-12-18', 'DD/MM/YYYY'), '18/12/2026');
    assert.equal(formatDisplayDate('2026-12-18', 'YYYY-MM-DD'), '2026-12-18');

    assert.equal(parseFlexibleDateInput('18-12-2026'), '2026-12-18');
    assert.equal(parseFlexibleDateInput('18/12/2026'), '2026-12-18');
    assert.equal(parseFlexibleDateInput('2026-12-18'), '2026-12-18');
    assert.equal(parseFlexibleDateInput('5-3-2026'), '2026-03-05');

    assert.equal(parseFlexibleDateInput('31-04-2026'), null);
    assert.equal(parseFlexibleDateInput('29-02-2026'), null);
    assert.equal(parseFlexibleDateInput('29-02-2024'), '2024-02-29');
    assert.equal(isValidISODate('2026-13-01'), false);
    assert.equal(isValidISODate('2026-02-29'), false);
    assert.equal(isValidISODate('2024-02-29'), true);
  });

  it('computes calendar ranges, leap years, year boundaries, and Monday weeks', () => {
    assert.equal(addDays('2026-12-18', -1), '2026-12-17');
    assert.equal(addDays('2026-12-31', 1), '2027-01-01');
    assert.equal(diffDays('2026-12-12', '2026-12-18'), 6);

    assert.deepEqual(getMonthRange('2024-02'), { start: '2024-02-01', end: '2024-02-29' });
    assert.deepEqual(getMonthRange('2026-02'), { start: '2026-02-01', end: '2026-02-28' });
    assert.equal(shiftYearMonth('2026-01', -1), '2025-12');
    assert.equal(shiftYearMonth('2026-12', 1), '2027-01');

    // 2026-12-18 is a Friday -> Monday 2026-12-14 to Sunday 2026-12-20
    assert.deepEqual(getWeekRangeMonday('2026-12-18'), {
      start: '2026-12-14',
      end: '2026-12-20',
    });

    assert.deepEqual(getQuickDateRange('last-7', '2026-12-18'), {
      start: '2026-12-12',
      end: '2026-12-18',
    });
    assert.deepEqual(getQuickDateRange('prev-month', '2026-01-10'), {
      start: '2025-12-01',
      end: '2025-12-31',
    });
  });
});

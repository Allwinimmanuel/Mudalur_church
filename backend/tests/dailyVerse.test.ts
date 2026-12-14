import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  assignUniqueVersesForDate,
  getActiveVersePeriodDate,
  getTamilVersePool,
} from '../src/jobs/dailyVerseScheduler';

describe('Daily Bible Verse Scheduler', () => {
  it('loads a verified Tamil Bible pool with > 30,000 verses', () => {
    const pool = getTamilVersePool();
    assert.ok(pool.length > 30000, `Expected > 30000 verses, got ${pool.length}`);
  });

  it('assigns 500 unique Bible verse references for 500 members on the same date', () => {
    const members = Array.from({ length: 500 }, (_, i) => ({
      churchId: (i % 5) + 1,
      userId: i + 1,
    }));
    const assignments = assignUniqueVersesForDate('2026-12-14', members);
    assert.equal(assignments.size, 500);
    const refs = new Set(Array.from(assignments.values()).map((v) => v.reference));
    assert.equal(refs.size, 500);
  });

  it('throws an explicit error if the verse pool is insufficient instead of duplicating', () => {
    const smallPool = getTamilVersePool().slice(0, 3);
    const members = [
      { churchId: 1, userId: 1 },
      { churchId: 1, userId: 2 },
      { churchId: 1, userId: 3 },
      { churchId: 1, userId: 4 },
    ];
    assert.throws(
      () => assignUniqueVersesForDate('2026-12-14', members, new Set(), smallPool),
      /Insufficient unique Bible verses/
    );
  });

  it('keeps the active verse period from 05:00:00 AM IST to 04:59:59 AM IST the next day', () => {
    // 2026-12-14T23:29:59Z === 2026-12-15 04:59:59 IST (still Dec 14 period)
    const before5amIst = new Date('2026-12-14T23:29:59Z');
    assert.equal(getActiveVersePeriodDate(before5amIst), '2026-12-14');

    // 2026-12-14T23:30:00Z === 2026-12-15 05:00:00 IST (switches to Dec 15 period)
    const at5amIst = new Date('2026-12-14T23:30:00Z');
    assert.equal(getActiveVersePeriodDate(at5amIst), '2026-12-15');
  });
});

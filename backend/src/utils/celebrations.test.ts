import assert from 'assert';

function isLeapYear(y: number): boolean {
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
}

function getOccurrenceInYear(date: Date, year: number): Date {
  const m = date.getUTCMonth();
  let d = date.getUTCDate();
  if (m === 1 && d === 29 && !isLeapYear(year)) d = 28;
  return new Date(Date.UTC(year, m, d));
}

function daysUntilNextOccurrence(date: Date, now: Date): number {
  const todayUtc = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  let next = getOccurrenceInYear(date, now.getUTCFullYear());
  if (next < todayUtc) next = getOccurrenceInYear(date, now.getUTCFullYear() + 1);
  return Math.round((next.getTime() - todayUtc.getTime()) / (1000 * 60 * 60 * 24));
}

// Leap-year Feb 29 handling in non-leap year (2026)
const feb29 = new Date(Date.UTC(2000, 1, 29));
assert.strictEqual(getOccurrenceInYear(feb29, 2026).toISOString().split('T')[0], '2026-02-28');
assert.strictEqual(getOccurrenceInYear(feb29, 2024).toISOString().split('T')[0], '2024-02-29');

// Year-boundary Dec 28 -> Jan 2
const jan2 = new Date(Date.UTC(1995, 0, 2));
const dec28 = new Date(Date.UTC(2026, 11, 28));
assert.strictEqual(daysUntilNextOccurrence(jan2, dec28), 5);

console.log('All celebration date & leap-year tests passed!');

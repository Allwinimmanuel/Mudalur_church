import assert from 'assert';
import { calculateEasterSunday, generateLiturgicalObservances } from './liturgicalCalendar';

function iso(d: Date): string {
  return d.toISOString().split('T')[0];
}

// Known historical & future Gregorian Easter dates
assert.strictEqual(iso(calculateEasterSunday(2024)), '2024-03-31');
assert.strictEqual(iso(calculateEasterSunday(2025)), '2025-04-20');
assert.strictEqual(iso(calculateEasterSunday(2026)), '2026-04-05');
assert.strictEqual(iso(calculateEasterSunday(2027)), '2027-03-28');

// Verify derived dates for 2026
const obs2026 = generateLiturgicalObservances(2026);
const byKey = new Map(obs2026.map((o) => [o.observanceKey, iso(o.startDate)]));
assert.strictEqual(byKey.get('ASH_WEDNESDAY'), '2026-02-18');
assert.strictEqual(byKey.get('PALM_SUNDAY'), '2026-03-29');
assert.strictEqual(byKey.get('GOOD_FRIDAY'), '2026-04-03');
assert.strictEqual(byKey.get('EASTER_SUNDAY'), '2026-04-05');
assert.strictEqual(byKey.get('PENTECOST'), '2026-05-24');
assert.strictEqual(byKey.get('ADVENT_1'), '2026-11-29');

console.log('All liturgicalCalendar tests passed!');

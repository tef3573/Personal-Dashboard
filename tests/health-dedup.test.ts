import { deduplicateHealthEvents, type HealthEventCandidate } from '../src/health/dedup.ts';

const overlapDates = [
  '2024-10-07',
  '2024-10-14',
  '2024-10-28',
  '2024-11-11',
  '2024-12-30',
  '2025-01-15',
  '2025-03-15',
  '2025-03-30',
  '2025-08-15',
  '2025-10-02',
  '2026-02-27',
  '2026-09-19',
];

const userId = 'user-123';
const pairedEvents: HealthEventCandidate[] = overlapDates.flatMap((day, i) => [
  {
    userId,
    metricType: 'body_mass',
    source: 'myfitnesspal',
    recordedAt: `${day}T14:00:00Z`,
    value: 75 + i * 0.1,
    bucketMinutes: 1440,
  },
  {
    userId,
    metricType: 'body_mass',
    source: 'vesync',
    recordedAt: `${day}T08:05:00Z`,
    value: 75 + i * 0.1,
    bucketMinutes: 1440,
  },
]);

const firstRun = deduplicateHealthEvents(pairedEvents);
if (firstRun.unique.length !== 12) {
  throw new Error(`Expected 12 unique events, got ${firstRun.unique.length}`);
}
if (firstRun.duplicates.length !== 12) {
  throw new Error(`Expected 12 duplicates, got ${firstRun.duplicates.length}`);
}
if (!firstRun.unique.every((e) => e.source === 'vesync')) {
  throw new Error('Expected VeSync to win every same-day BodyMass overlap');
}

const secondRun = deduplicateHealthEvents([...firstRun.unique, ...pairedEvents]);
if (secondRun.unique.length !== 12) {
  throw new Error(`Expected idempotent re-import of 12, got ${secondRun.unique.length}`);
}

console.log('PASS: 12 overlaps collapsed to VeSync; re-import is idempotent.');

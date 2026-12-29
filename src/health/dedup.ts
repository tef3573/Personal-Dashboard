export type HealthSourceName = 'vesync' | 'apple_health' | 'myfitnesspal' | 'manual';

export interface HealthEventCandidate {
  userId: string;
  metricType: string; // e.g. 'body_mass', 'body_fat_pct', 'bmi', 'lean_body_mass', 'height'
  source: HealthSourceName;
  recordedAt: string; // ISO timestamp
  value: number; // already standardized to canonical unit (e.g. kg, cm, %)
  bucketMinutes?: number; // default 1440 (same-day) for scale/body-comp, 5 for workouts
}

const SOURCE_PRIORITY: Record<HealthSourceName, number> = {
  vesync: 3,
  apple_health: 2,
  myfitnesspal: 1,
  manual: 4,
};

export function buildDedupKey(e: HealthEventCandidate): string {
  const bucketMs = (e.bucketMinutes ?? 1440) * 60_000;
  const ts = Date.parse(e.recordedAt);
  const bucket = Number.isFinite(ts) ? Math.floor(ts / bucketMs) : e.recordedAt.slice(0, 10);
  const roundedVal = Number(e.value.toFixed(2));
  return `${e.userId}:${e.metricType}:${bucket}:${roundedVal}`;
}

export function deduplicateHealthEvents(events: HealthEventCandidate[]) {
  const winners = new Map<string, HealthEventCandidate>();
  const duplicates: Array<{ kept: HealthEventCandidate; dropped: HealthEventCandidate }> = [];

  for (const ev of events) {
    const key = buildDedupKey(ev);
    const existing = winners.get(key);
    if (!existing) {
      winners.set(key, ev);
      continue;
    }

    const existingRank = SOURCE_PRIORITY[existing.source] ?? 0;
    const nextRank = SOURCE_PRIORITY[ev.source] ?? 0;

    if (nextRank > existingRank) {
      duplicates.push({ kept: ev, dropped: existing });
      winners.set(key, ev);
    } else {
      duplicates.push({ kept: existing, dropped: ev });
    }
  }

  return {
    unique: Array.from(winners.values()),
    duplicates,
  };
}
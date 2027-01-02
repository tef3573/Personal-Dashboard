export type Reading = {
  kind: string; label: string; local_day: string; source_id: string;
  starts_at: string; ends_at: string; utc_offset_minutes: number;
  amount: number | null; record_key: string; duration_seconds: number | null;
};
type Day = {steps: number; workout: boolean; sleepMinutes: number};
export type HabitDay = {days: string[]; skippedHealthDays?: string[]};
const asleep = new Set(['asleep_core','asleep_deep','asleep_rem','asleep_unspecified']);
const hour = 3600000;

export function summarizeHabits(rows: Reading[], days: string[], now: number) {
  const result = new Map<string, Day>();
  const seen = new Set<string>();
  const events = rows.filter(row => {
    if (!row.record_key.startsWith('hk:') || seen.has(row.record_key) ||
        !(Date.parse(row.ends_at) <= now)) return false;
    seen.add(row.record_key);
    return true;
  });
  for (const day of days) {
    const steps = new Map<string,number>();
    const spans: [number,number][] = [];
    let workout = false;
    const noon = Date.parse(day + 'T12:00:00Z');
    for (const row of events) {
      const start = Date.parse(row.starts_at);
      const end = Date.parse(row.ends_at);
      if (row.kind === 'sleep' && asleep.has(row.label)) {
        // Clip in absolute time using each sample's recorded local noon.
        const limit = noon - row.utc_offset_minutes * 60000;
        const a = Math.max(start, limit - 24 * hour);
        const b = Math.min(end, limit);
        if (b > a) spans.push([a,b]);
      } else if (row.local_day === day) {
        if (row.kind === 'workout' && end > start && (row.duration_seconds == null || row.duration_seconds > 0)) workout = true;
        if (row.kind === 'quantity' && row.label === 'steps' && row.amount != null && row.amount > 0) {
          steps.set(row.source_id, (steps.get(row.source_id) ?? 0) + row.amount);
        }
      }
    }
    let elapsed = 0, last = -Infinity;
    for (const [start,end] of spans.sort((a,b) => a[0]-b[0])) {
      elapsed += Math.max(0, end - Math.max(last, start));
      last = Math.max(last, end);
    }
    // Watch and phone may report the same steps. Avoid adding device totals.
    result.set(day, {steps: Math.max(0,...steps.values()), workout, sleepMinutes: elapsed / 60000});
  }
  return result;
}

export function completed(h: HabitDay, day: string, automatic: boolean) {
  return h.days.includes(day) || (automatic && !h.skippedHealthDays?.includes(day));
}

export function toggleDay<T extends HabitDay>(habit:T, day:string, automatic:boolean) {
  const wasDone = completed(habit,day,automatic);
  const skipped = (habit.skippedHealthDays ?? []).filter(d => d !== day);
  return {
    ...habit,
    days: wasDone ? habit.days.filter(d => d !== day) : automatic ? habit.days : [...habit.days,day],
    skippedHealthDays: wasDone && automatic ? [...skipped, day] : skipped,
  };
}

export type HabitSettings = { movement: string; sleep: string; steps: number; hours: number };
type NamedHabit = HabitDay & { id: string; text: string; area: string };

export function withHealthHabits(habits: NamedHabit[], settings?: HabitSettings) {
  // Migrate once so a removed sleep habit stays removed.
  if (settings) return { habits, healthHabits: settings };
  const existing = habits.find(h => /^sleep$/i.test(h.text.trim()));
  const sleep = existing ?? { id: 'apple-health-sleep', text: 'Sleep', area: 'Physical Health', days: [] };
  const movement = habits.find(h => /^movement(?:$| \()/i.test(h.text.trim()));
  return {
    habits: existing ? habits : [...habits, sleep],
    healthHabits: { movement: movement?.id ?? '', sleep: sleep.id, steps: 1000, hours: 7 },
  };
}

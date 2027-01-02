export const movementTactic = 'Move body (workout, walk, or 10-min stretch floor)';

export type WorkoutRule = {
  tacticId: string;
  excluded: string[];
};

export type HealthWorkout = {
  record_key: string;
  local_day: string;
  starts_at: string;
  ends_at: string;
  label: string;
  duration_seconds: number | null;
};

export function eligibleWorkouts(rows: HealthWorkout[], start: string, end: string, now: number) {
  const seen = new Set<string>();
  return rows.filter(row => {
    const finish = Date.parse(row.ends_at);
    if (!row.record_key.startsWith('hk:') || seen.has(row.record_key) ||
        row.local_day < start || row.local_day >= end ||
        !(finish > Date.parse(row.starts_at) && finish <= now) ||
        (row.duration_seconds != null && !(row.duration_seconds > 0))) return false;
    seen.add(row.record_key);
    return true;
  });
}

// Derive credit from the current snapshot. Never increment persisted manual logs on refresh.
export function weeklyCount(tactic: {id:string; logs:Record<string, number>}, week: string,
                            linkedId: string, credits: number) {
  return (tactic.logs[week] || 0) + (tactic.id === linkedId ? credits : 0);
}

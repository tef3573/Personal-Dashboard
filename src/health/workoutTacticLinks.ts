export interface WorkoutTacticLink {
  workoutId: string;
  goalId: string;
  tacticId: string;
  weekKey: string;
  linkedAt: string;
}

const LINKS_STORAGE_KEY = 'mv_health_tactic_links_v1';

export function readWorkoutTacticLinks(): Record<string, WorkoutTacticLink> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(LINKS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function writeWorkoutTacticLinks(links: Record<string, WorkoutTacticLink>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LINKS_STORAGE_KEY, JSON.stringify(links));
  } catch {}
}

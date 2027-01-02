import { useEffect, useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { eligibleWorkouts, type HealthWorkout } from './workoutCredit';

export function useWorkoutCredit(db: SupabaseClient | null | undefined, owner: string | undefined,
                                 start: string, end: string) {
  const [snapshot, setSnapshot] = useState<{
    owner: string; start: string; rows: HealthWorkout[]; failed: boolean;
  }>();
  useEffect(() => {
    if (!db || !owner || !start || !end) return;
    let active = true;
    let pending = false;
    const refresh = async () => {
      if (pending || document.hidden) return;
      pending = true;
      try {
        const {data, error} = await db.from('health_events')
          .select('record_key,local_day,starts_at,ends_at,label,duration_seconds')
          .eq('user_id', owner).eq('kind', 'workout').like('record_key', 'hk:%')
          .gte('local_day', start).lt('local_day', end).order('starts_at')
          .returns<HealthWorkout[]>();
        if (error) throw error;
        if (active) setSnapshot({ owner, start, rows: eligibleWorkouts(data ?? [], start, end, Date.now()), failed: false });
      } catch {
        if (active) setSnapshot(prev => ({ owner, start, failed: true,
          rows: prev?.owner === owner && prev.start === start ? prev.rows : [] }));
      } finally {
        pending = false;
      }
    };
    void refresh();
    const timer = window.setInterval(refresh, 60000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [db, owner, start, end]);
  return snapshot && owner === snapshot.owner && start === snapshot.start ? snapshot : undefined;
}

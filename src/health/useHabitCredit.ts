import { useEffect, useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { summarizeHabits, type Reading } from './habitCredit';

export function useHabitCredit(db: SupabaseClient | null | undefined, owner: string | undefined,
                               week: string, shift: (date:string, n:number) => string) {
  const [snapshot,setSnapshot] = useState<{
    owner:string; week:string; days:ReturnType<typeof summarizeHabits>; failed:boolean;
  }>();
  useEffect(() => {
    if (!db || !owner || !week) return;
    let active = true;
    let pending = false;
    const days = Array.from({length:7}, (_,i) => shift(week,i));
    const refresh = async () => {
      if (pending || document.hidden) return;
      pending = true;
      try {
        const rows: Reading[] = [];
        for (let offset=0; active; offset+=500) {
          const {data,error} = await db.from('health_events')
            .select('kind,label,local_day,source_id,starts_at,ends_at,utc_offset_minutes,amount,record_key,duration_seconds')
            .eq('user_id',owner).like('record_key','hk:%')
            .or('kind.eq.workout,kind.eq.sleep,label.eq.steps')
            .gte('local_day',shift(week,-1)).lt('local_day',shift(week,7))
            .order('id').range(offset,offset+499).returns<Reading[]>();
          if (error) throw error;
          rows.push(...(data ?? []));
          if (!data || data.length < 500) break;
        }
        if (active) setSnapshot({owner,week,days:summarizeHabits(rows,days,Date.now()),failed:false});
      } catch {
        if (active) setSnapshot(prev => ({owner,week,failed:true,
          days:prev?.owner === owner && prev.week === week ? prev.days : new Map()}));
      } finally { pending = false; }
    };
    void refresh();
    const timer = window.setInterval(refresh,60000);
    document.addEventListener('visibilitychange',refresh);
    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange',refresh);
    };
  }, [db,owner,week,shift]);
  return snapshot?.owner === owner && snapshot?.week === week ? snapshot : undefined;
}

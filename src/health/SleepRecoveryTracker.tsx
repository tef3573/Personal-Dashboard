import React, { useEffect, useMemo, useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';

export interface ManualSleepEntry {
  id: string;
  date: string;
  hours: number;
  quality: number; // 1-5
  notes?: string;
}

interface SessionRow {
  id: string;
  label: string;
  starts_at: string;
  ends_at: string;
  duration_seconds: number | null;
  energy_kcal: number | null;
  distance_m: number | null;
  health_sources: {display_name: string} | null;
}

interface Props {
  db?: SupabaseClient;
  userId?: string;
}

const STORAGE_KEY = 'mv_health_sleep_v1';

function loadManual(): ManualSleepEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function SleepRecoveryTracker({ db, userId }: Props) {
  const [entries, setEntries] = useState<ManualSleepEntry[]>(loadManual);
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [hours, setHours] = useState('7.5');
  const [quality, setQuality] = useState('4');
  const [notes, setNotes] = useState('');
  const [syncedMetrics, setSyncedMetrics] = useState<{
    asleep?: string;
    latestHrv?: string;
    latestRhr?: string;
    latestResp?: string;
  }>({});
  const [workouts, setWorkouts] = useState<SessionRow[]>([]);
  const [syncError, setSyncError] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
    } catch {
      // ignore storage quota errors
    }
  }, [entries]);

  useEffect(() => {
    if (!db || !userId) return;
    let active = true;
    let pending = false;
    const refresh = async () => {
      if (pending || document.hidden) return;
      pending = true;
      const latest = async (label: string) => db.from('health_events')
        .select('amount,unit').eq('user_id',userId).eq('label',label)
        .order('starts_at',{ascending:false}).limit(1).maybeSingle();
      const [sleep, sessions, hrv, resting, breathing] = await Promise.all([
        db.rpc('healthkit_sleep_seconds'),
        db.from('health_events').select('id,label,starts_at,ends_at,duration_seconds,energy_kcal,distance_m,health_sources(display_name)')
          .eq('user_id',userId).eq('kind','workout').like('record_key','hk:%')
          .order('starts_at',{ascending:false}).limit(10),
        latest('hrv_sdnn'),latest('resting_heart_rate'),latest('respiratory_rate')
      ]);
      pending = false;
      if (!active) return;
      setSyncError([sleep,sessions,hrv,resting,breathing].some(result=>result.error));
      setWorkouts((sessions.data ?? []) as unknown as SessionRow[]);
      const format = (row: {amount:number;unit:string}|null) =>
        row?.amount != null ? row.amount.toLocaleString(undefined,{maximumFractionDigits:1})+' '+row.unit : undefined;
      const minutes = Math.round(Number(sleep.data)/60);
      setSyncedMetrics({
        asleep: sleep.data == null ? undefined : Math.floor(minutes/60)+'h '+minutes%60+'m',
        latestHrv:format(hrv.data),latestRhr:format(resting.data),latestResp:format(breathing.data)
      });
    };
    void refresh();
    const timer = window.setInterval(refresh,60000);
    document.addEventListener('visibilitychange',refresh);
    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange',refresh);
    };
  }, [db, userId]);

  const avgHours = useMemo(() => {
    if (!entries.length) return null;
    const sum = entries.reduce((acc, e) => acc + e.hours, 0);
    return (sum / entries.length).toFixed(1);
  }, [entries]);

  function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const h = Number(hours);
    const q = Math.min(5, Math.max(1, Number(quality) || 3));
    if (Number.isNaN(h) || h <= 0) return;

    const item: ManualSleepEntry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      date,
      hours: h,
      quality: q,
      notes: notes.trim() || undefined,
    };
    setEntries((prev) => [item, ...prev]);
    setNotes('');
  }

  function handleDelete(id: string) {
    setEntries((prev) => prev.filter((item) => item.id !== id));
  }

  return (
    <section
      aria-label="Sleep and Recovery"
      style={{
        backgroundColor: 'var(--health-surface, #FDDCBF)',
        border: '1px solid rgba(92, 29, 51, 0.22)',
        borderLeft: '4px solid #701939',
        borderRadius: '14px',
        padding: '22px',
        marginTop: '20px',
        color: '#1c1917',
      }}
    >
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'baseline',
          gap: '12px',
          marginBottom: '14px',
        }}
      >
        <div>
          <div
            style={{
              fontSize: '11px',
              fontWeight: 600,
              letterSpacing: '0.14em',
              textTransform: 'uppercase',
              color: '#701939',
            }}
          >
            Recovery &amp; Sleep · #68
          </div>
          <h2
            style={{
              fontFamily: 'Georgia, "Times New Roman", serif',
              fontSize: '22px',
              fontWeight: 500,
              margin: '2px 0 0',
            }}
          >
            Sleep &amp; Recovery
          </h2>
        </div>
        <div style={{ fontSize: '12px', color: '#5D4E17' }}>
          Apple Health · Recovery
        </div>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
          gap: '10px',
          marginBottom: '16px',
        }}
      >
        {[
          { label: 'Avg Manual Sleep', value: avgHours ? `${avgHours} hr` : '—', sub: `${entries.length} check-ins` },
          { label: 'Time asleep', value: syncedMetrics.asleep ?? '—', sub: 'Last 24 hours' },
          { label: 'Latest HRV', value: syncedMetrics.latestHrv ?? '—', sub: 'Autonomic recovery' },
          { label: 'Latest Resting HR', value: syncedMetrics.latestRhr ?? '—', sub: 'Apple Health' },
          { label: 'Respiratory rate', value: syncedMetrics.latestResp ?? '—', sub: 'Latest reading' },
        ].map((kpi) => (
          <div
            key={kpi.label}
            style={{
              backgroundColor: 'var(--health-inset, #FFF3E6)',
              border: '1px solid rgba(92, 29, 51, 0.14)',
              borderRadius: '10px',
              padding: '12px 14px',
            }}
          >
            <div style={{ fontSize: '11px', color: '#5D4E17', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
              {kpi.label}
            </div>
            <div style={{ fontFamily: 'Georgia, serif', fontSize: '20px', fontWeight: 600, margin: '4px 0 2px' }}>
              {kpi.value}
            </div>
            <div style={{ fontSize: '11px', color: '#847530' }}>{kpi.sub}</div>
          </div>
        ))}
      </div>

      {syncError && <p role="status">Some Apple Health readings could not be refreshed.</p>}
      {userId && <div style={{color:'#442035',margin:'18px 0'}}>
        <h3>Recent Apple Health workouts</h3>
        {!workouts.length && !syncError && <p>No synced workouts yet.</p>}
        {workouts.map(w=>{
          const seconds = w.duration_seconds ?? (Date.parse(w.ends_at)-Date.parse(w.starts_at))/1000;
          return <p key={w.id} style={{padding:'8px 0',borderBottom:'1px solid #dacacc'}}>
            <strong>{w.label.replace(/([a-z])([A-Z])/g,'$1 $2')}</strong> · {new Date(w.starts_at).toLocaleString()}
            {' · '}{Math.round(seconds/60)} min{w.duration_seconds == null ? ' elapsed' : ''}
            {w.energy_kcal != null && ' · '+Math.round(w.energy_kcal)+' kcal'}
            {w.distance_m != null && ' · '+(w.distance_m/1000).toFixed(2)+' km'}
            {' · '}{w.health_sources?.display_name ?? 'Apple Health'}
          </p>
        })}
      </div>}
      <form
        onSubmit={handleAdd}
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))',
          gap: '10px',
          alignItems: 'end',
          marginBottom: '14px',
        }}
      >
        <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', color: '#5D4E17' }}>
          Date
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            style={{ backgroundColor: 'var(--health-inset, #FFF3E6)', border: '1px solid rgba(92, 29, 51, 0.2)', borderRadius: '8px', padding: '8px 10px', fontSize: '13px' }}
          />
        </label>
        <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', color: '#5D4E17' }}>
          Hours
          <input
            type="number"
            step="0.1"
            min="0.5"
            max="18"
            value={hours}
            onChange={(e) => setHours(e.target.value)}
            required
            style={{ backgroundColor: 'var(--health-inset, #FFF3E6)', border: '1px solid rgba(92, 29, 51, 0.2)', borderRadius: '8px', padding: '8px 10px', fontSize: '13px' }}
          />
        </label>
        <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', color: '#5D4E17' }}>
          Recovery (1–5)
          <select
            value={quality}
            onChange={(e) => setQuality(e.target.value)}
            style={{ backgroundColor: 'var(--health-inset, #FFF3E6)', border: '1px solid rgba(92, 29, 51, 0.2)', borderRadius: '8px', padding: '8px 10px', fontSize: '13px' }}
          >
            <option value="5">5 · Primed</option>
            <option value="4">4 · Good</option>
            <option value="3">3 · Neutral</option>
            <option value="2">2 · Groggy</option>
            <option value="1">1 · Depleted</option>
          </select>
        </label>
        <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '11px', fontWeight: 600, textTransform: 'uppercase', color: '#5D4E17' }}>
          Notes
          <input
            type="text"
            placeholder="e.g. Late caffeine"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            style={{ backgroundColor: 'var(--health-inset, #FFF3E6)', border: '1px solid rgba(92, 29, 51, 0.2)', borderRadius: '8px', padding: '8px 10px', fontSize: '13px' }}
          />
        </label>
        <button
          type="submit"
          style={{
            backgroundColor: '#701939',
            color: '#FFF3E6',
            border: 'none',
            borderRadius: '8px',
            padding: '9px 14px',
            fontSize: '13px',
            fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          + Log Sleep
        </button>
      </form>

      {entries.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          {entries.map((entry) => (
            <div
              key={entry.id}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                backgroundColor: 'var(--health-inset, #FFF3E6)',
                border: '1px solid rgba(92, 29, 51, 0.1)',
                borderRadius: '8px',
                padding: '8px 12px',
                fontSize: '13px',
              }}
            >
              <div>
                <span style={{ fontFamily: 'monospace', marginRight: '10px' }}>{entry.date}</span>
                <strong>{entry.hours} hr</strong> · Quality {entry.quality}/5
                {entry.notes && <span style={{ color: '#847530', marginLeft: '8px' }}>{entry.notes}</span>}
              </div>
              <button
                type="button"
                onClick={() => handleDelete(entry.id)}
                style={{ background: 'none', border: 'none', color: '#847530', cursor: 'pointer', fontSize: '12px' }}
              >
                Remove
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export default SleepRecoveryTracker;

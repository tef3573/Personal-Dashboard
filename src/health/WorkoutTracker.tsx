import React, { useEffect, useMemo, useState } from 'react';
import {
  readWorkoutTacticLinks,
  writeWorkoutTacticLinks,
  type WorkoutTacticLink,
} from './workoutTacticLinks';

export interface WorkoutSession {
  id: string;
  date: string;
  exercise: string;
  sets: number;
  reps: number;
  weight: number;
  unit: 'lb' | 'kg';
  notes?: string;
}

const STORAGE_KEY = 'mv_health_workouts_v1';

function loadSessions(): WorkoutSession[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export interface TacticOption {
  id: string;
  goalId: string;
  label: string;
}

export interface WorkoutTrackerProps {
  prefill?: { exercise: string; sets: number; reps: number; weight: number; unit: 'lb' | 'kg' } | null;
  tacticOptions?: TacticOption[];
  activeWeekKey?: string;
  onSyncTacticCount?: (tacticId: string, weekKey: string, delta: 1 | -1) => void;
}

export function WorkoutTracker({
  tacticOptions = [],
  activeWeekKey = '',
  onSyncTacticCount,
}: WorkoutTrackerProps) {
  const [sessions, setSessions] = useState<WorkoutSession[]>(loadSessions);
  useEffect(() => {
    if (!prefill) return;
    if (typeof setExercise === 'function') setExercise(prefill.exercise);
    if (typeof setSets === 'function') setSets(String(prefill.sets));
    if (typeof setReps === 'function') setReps(String(prefill.reps));
    if (typeof setWeight === 'function') setWeight(String(prefill.weight));
    if (typeof setUnit === 'function') setUnit(prefill.unit);
  }, [prefill])
  const [exercise, setExercise] = useState('');
  const [sets, setSets] = useState('3');
  const [reps, setReps] = useState('10');
  const [weight, setWeight] = useState('');
  const [unit, setUnit] = useState<'lb' | 'kg'>('lb');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState('');
  const [filterExercise, setFilterExercise] = useState<string>('ALL');
  const [linksByWorkoutId, setLinksByWorkoutId] = useState<Record<string, WorkoutTacticLink>>(() => readWorkoutTacticLinks());

  function handleLinkChange(sessionId: string, nextTacticId: string) {
    const prevLink = linksByWorkoutId[sessionId];
    if (prevLink && onSyncTacticCount) {
      onSyncTacticCount(prevLink.tacticId, prevLink.weekKey, -1);
    }

    const nextLinks = { ...linksByWorkoutId };
    if (!nextTacticId) {
      delete nextLinks[sessionId];
      setLinksByWorkoutId(nextLinks);
      writeWorkoutTacticLinks(nextLinks);
      return;
    }

    const matched = tacticOptions.find((opt) => opt.id === nextTacticId);
    const weekKey = activeWeekKey || new Date().toISOString().slice(0, 10);
    nextLinks[sessionId] = {
      workoutId: sessionId,
      goalId: matched?.goalId || '',
      tacticId: nextTacticId,
      weekKey,
      linkedAt: new Date().toISOString(),
    };
    setLinksByWorkoutId(nextLinks);
    writeWorkoutTacticLinks(nextLinks);

    if (onSyncTacticCount) {
      onSyncTacticCount(nextTacticId, weekKey, 1);
    }
  }

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(sessions));
    } catch {
      // ignore storage quota errors
    }
  }, [sessions]);

  const exercises = useMemo(() => {
    const set = new Set(sessions.map((s) => s.exercise));
    return ['ALL', ...Array.from(set)];
  }, [sessions]);

  const filtered = useMemo(() => {
    const list =
      filterExercise === 'ALL'
        ? sessions
        : sessions.filter((s) => s.exercise === filterExercise);
    return [...list].sort((a, b) => b.date.localeCompare(a.date));
  }, [sessions, filterExercise]);

  const bestByExercise = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of sessions) {
      const volume = s.sets * s.reps * s.weight;
      const prev = map.get(s.exercise) ?? 0;
      if (volume > prev) map.set(s.exercise, volume);
    }
    return map;
  }, [sessions]);

  function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const cleanExercise = exercise.trim();
    const parsedWeight = Number(weight);
    const parsedSets = Math.max(1, Number(sets) || 1);
    const parsedReps = Math.max(1, Number(reps) || 1);
    if (!cleanExercise || Number.isNaN(parsedWeight)) return;

    const entry: WorkoutSession = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      date,
      exercise: cleanExercise,
      sets: parsedSets,
      reps: parsedReps,
      weight: parsedWeight,
      unit,
      notes: notes.trim() || undefined,
    };

    setSessions((prev) => [entry, ...prev]);
    setExercise('');
    setWeight('');
    setNotes('');
  }

  function handleDelete(id: string) {
    setSessions((prev) => prev.filter((s) => s.id !== id));
  }

  const totalVolume = useMemo(
    () => filtered.reduce((sum, s) => sum + s.sets * s.reps * s.weight, 0),
    [filtered]
  );

  return (
    <section
      aria-label="Workout and Strength Progression"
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
          alignItems: 'baseline',
          justifyContent: 'space-between',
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
            Strength Log · #67
          </div>
          <h2
            style={{
              fontFamily: 'Georgia, "Times New Roman", serif',
              fontSize: '22px',
              fontWeight: 500,
              margin: '2px 0 0',
            }}
          >
            Workout &amp; Strength Progression
          </h2>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '12px' }}>
          <span style={{ color: '#5D4E17' }}>
            Volume: <strong style={{ color: '#701939' }}>{totalVolume.toLocaleString()}</strong>
          </span>
          <select
            aria-label="Filter exercise"
            value={filterExercise}
            onChange={(e) => setFilterExercise(e.target.value)}
            style={{
              backgroundColor: 'var(--health-inset, #FFF3E6)',
              border: '1px solid rgba(92, 29, 51, 0.25)',
              borderRadius: '8px',
              padding: '6px 10px',
              fontSize: '12px',
              color: '#1c1917',
            }}
          >
            {exercises.map((ex) => (
              <option key={ex} value={ex}>
                {ex === 'ALL' ? 'All exercises' : ex}
              </option>
            ))}
          </select>
        </div>
      </div>

      <form
        onSubmit={handleAdd}
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))',
          gap: '10px',
          alignItems: 'end',
          marginBottom: '16px',
        }}
      >
        <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '11px', fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#5D4E17' }}>
          Date
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            style={{
              backgroundColor: 'var(--health-inset, #FFF3E6)',
              border: '1px solid rgba(92, 29, 51, 0.2)',
              borderRadius: '8px',
              padding: '8px 10px',
              fontSize: '13px',
              color: '#1c1917',
            }}
          />
        </label>
        <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '11px', fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#5D4E17' }}>
          Exercise
          <input
            type="text"
            placeholder="e.g. Squat"
            value={exercise}
            onChange={(e) => setExercise(e.target.value)}
            required
            style={{
              backgroundColor: 'var(--health-inset, #FFF3E6)',
              border: '1px solid rgba(92, 29, 51, 0.2)',
              borderRadius: '8px',
              padding: '8px 10px',
              fontSize: '13px',
              color: '#1c1917',
            }}
          />
        </label>
        <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '11px', fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#5D4E17' }}>
          Sets
          <input
            type="number"
            min={1}
            value={sets}
            onChange={(e) => setSets(e.target.value)}
            style={{
              backgroundColor: 'var(--health-inset, #FFF3E6)',
              border: '1px solid rgba(92, 29, 51, 0.2)',
              borderRadius: '8px',
              padding: '8px 10px',
              fontSize: '13px',
              color: '#1c1917',
            }}
          />
        </label>
        <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '11px', fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#5D4E17' }}>
          Reps
          <input
            type="number"
            min={1}
            value={reps}
            onChange={(e) => setReps(e.target.value)}
            style={{
              backgroundColor: 'var(--health-inset, #FFF3E6)',
              border: '1px solid rgba(92, 29, 51, 0.2)',
              borderRadius: '8px',
              padding: '8px 10px',
              fontSize: '13px',
              color: '#1c1917',
            }}
          />
        </label>
        <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '11px', fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#5D4E17' }}>
          Weight ({unit})
          <input
            type="number"
            step="any"
            placeholder="0"
            value={weight}
            onChange={(e) => setWeight(e.target.value)}
            required
            style={{
              backgroundColor: 'var(--health-inset, #FFF3E6)',
              border: '1px solid rgba(92, 29, 51, 0.2)',
              borderRadius: '8px',
              padding: '8px 10px',
              fontSize: '13px',
              color: '#1c1917',
            }}
          />
        </label>
        <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '11px', fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#5D4E17' }}>
          Unit
          <select
            value={unit}
            onChange={(e) => setUnit(e.target.value as 'lb' | 'kg')}
            style={{
              backgroundColor: 'var(--health-inset, #FFF3E6)',
              border: '1px solid rgba(92, 29, 51, 0.2)',
              borderRadius: '8px',
              padding: '8px 10px',
              fontSize: '13px',
              color: '#1c1917',
            }}
          >
            <option value="lb">lb</option>
            <option value="kg">kg</option>
          </select>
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
          + Log Set
        </button>
      </form>

      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
          <thead>
            <tr style={{ textAlign: 'left', borderBottom: '1px solid rgba(92, 29, 51, 0.18)' }}>
              <th style={{ padding: '8px 6px' }}>Date</th>
              <th style={{ padding: '8px 6px' }}>Exercise</th>
              <th style={{ padding: '8px 6px' }}>Scheme</th>
              <th style={{ padding: '8px 6px' }}>Best Vol</th>
              <th style={{ padding: '8px 6px' }} />
            </tr>
          </thead>
          <tbody>
            {filtered.map((s) => {
              const vol = s.sets * s.reps * s.weight;
              const isPR = bestByExercise.get(s.exercise) === vol;
              return (
                <tr key={s.id} style={{ borderBottom: '1px solid rgba(92, 29, 51, 0.08)' }}>
                  <td style={{ padding: '8px 6px', fontFamily: 'monospace' }}>{s.date}</td>
                  <td style={{ padding: '8px 6px' }}>
                    <strong>{s.exercise}</strong>
                    {s.notes && (
                      <span style={{ color: '#847530', marginLeft: '8px', fontSize: '12px' }}>
                        {s.notes}
                      </span>
                    )}
                  </td>
                  <td style={{ padding: '8px 6px' }}>
                    {s.sets}×{s.reps} @ {s.weight} {s.unit}
                  </td>
                  <td style={{ padding: '8px 6px', color: '#701939', fontWeight: isPR ? 600 : 400 }}>
                    {vol.toLocaleString()} {isPR ? '· PR' : ''}
                  </td>
                                    <td style={{ padding: '8px 6px' }}>
                    {tacticOptions.length > 0 ? (
                      <select
                        aria-label="Link to 12 Week Year tactic"
                        value={linksByWorkoutId[s.id]?.tacticId || ''}
                        onChange={(e) => handleLinkChange(s.id, e.target.value)}
                        style={{ fontSize: '12px', padding: '4px 6px', borderRadius: '6px', maxWidth: '220px' }}
                      >
                        <option value="">Link to 12 Week Year tactic…</option>
                        {tacticOptions.map((opt) => (
                          <option key={opt.id} value={opt.id}>{opt.label}</option>
                        ))}
                      </select>
                    ) : (
                      <span style={{ fontSize: '11px', color: '#847530' }}>No cycle tactics</span>
                    )}
                  </td>
<td style={{ padding: '8px 6px', textAlign: 'right' }}>
                    <button
                      type="button"
                      onClick={() => handleDelete(s.id)}
                      aria-label={`Delete ${s.exercise} entry`}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: '#847530',
                        cursor: 'pointer',
                        fontSize: '12px',
                      }}
                    >
                      Remove
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default WorkoutTracker;

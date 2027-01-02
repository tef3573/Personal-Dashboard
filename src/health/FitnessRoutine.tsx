import React, { useEffect, useMemo, useState } from 'react';

export type EnergyTier = 'full' | 'low' | 'quick';
export type ExerciseVersionKey = 'gym' | 'home' | 'swap';

export interface ExerciseVariant {
  name: string;
  sets: number;
  reps: number;
  weight?: number;
  unit?: 'lb' | 'kg';
  muscleWikiUrl?: string;
}

export interface RoutineExercise {
  id: string;
  variants: Record<ExerciseVersionKey, ExerciseVariant>;
}

export interface DayRoutine {
  day: string;
  focus: string;
  coreDay?: boolean;
  tiers: Record<
    EnergyTier,
    {
      label: string;
      duration: string;
      exercises: RoutineExercise[];
      notes?: string;
    }
  >;
}

export interface FitnessGoals {
  shortTerm: string;
  longTerm: string;
}

interface Props {
  onSendToWorkoutLog?: (exercise: {
    exercise: string;
    sets: number;
    reps: number;
    weight: number;
    unit: 'lb' | 'kg';
  }) => void;
  onGoToHealthCenter?: () => void;
}

const STORAGE_KEY_GOALS = 'mv_fitness_goals_v2';
const STORAGE_KEY_TIER = 'mv_fitness_energy_tier_v1';
const STORAGE_KEY_ROUTINE = 'mv_fitness_routine_v1';
const STORAGE_KEY_LOGGED_TODAY = 'mv_fitness_logged_today_v1';
const WORKOUT_SESSIONS_KEY = 'mv_workout_sessions_v1';

const DEFAULT_GOALS: FitnessGoals = {
  shortTerm: '2027 minimum: 3x workouts/week (gym or home with dumbbells, barbell & walking pad).',
  longTerm: 'Reach goal weight: 120–130 lbs · Walk 10–12k steps a day.',
};

const MUSCLE_WIKI_HOME = 'https://musclewiki.com/?model=f';

const mkEx = (
  id: string,
  gym: [string, number, number],
  home?: [string, number, number],
  swap?: [string, number, number]
): RoutineExercise => {
  const g = gym;
  const h = home ?? g;
  const s = swap ?? ['Walking Pad / Mobility', 1, 1];
  return {
    id,
    variants: {
      gym: { name: g[0], sets: g[1], reps: g[2], weight: 0, unit: 'lb', muscleWikiUrl: MUSCLE_WIKI_HOME },
      home: { name: h[0], sets: h[1], reps: h[2], weight: 0, unit: 'lb', muscleWikiUrl: MUSCLE_WIKI_HOME },
      swap: { name: s[0], sets: s[1], reps: s[2], weight: 0, unit: 'lb', muscleWikiUrl: MUSCLE_WIKI_HOME },
    },
  };
};

const DEFAULT_WEEKLY_ROUTINE: DayRoutine[] = [
  {
    day: 'Sunday',
    focus: 'Active Rest: Walking',
    tiers: {
      full: {
        label: 'Full Energy · Walking Pad',
        duration: '60 min',
        exercises: [mkEx('sun-f-1', ['Walking Pad (60 min)', 1, 1], ['Walking Pad (60 min)', 1, 1], ['Gentle Stretch', 1, 1])],
      },
      low: {
        label: 'Low Energy · Easy Walk',
        duration: '30 min',
        exercises: [mkEx('sun-l-1', ['Walking Pad (30 min)', 1, 1], ['Walking Pad (30 min)', 1, 1], ['Hip Mobility', 1, 10])],
      },
      quick: {
        label: 'Quick · Minimum Viable',
        duration: '15 min',
        exercises: [mkEx('sun-q-1', ['Walking Pad (15 min)', 1, 1], ['Walking Pad (15 min)', 1, 1], ['Deep Breathing', 1, 1])],
      },
    },
  },
  {
    day: 'Monday',
    focus: 'Strength: Lower Body (Push)',
    coreDay: true,
    tiers: {
      full: {
        label: 'Full Energy · Lower Push + Walk',
        duration: '50–60 min',
        exercises: [
          mkEx('mon-f-1', ['Barbell Back Squat', 3, 10], ['Dumbbell Box Squats', 3, 10], ['Glute Bridge', 3, 12]),
          mkEx('mon-f-2', ['Walking Lunges / Step-Ups', 3, 10], ['Dumbbell Step Up', 3, 10], ['Reverse Lunge (BW)', 2, 10]),
          mkEx('mon-f-3', ['Leg Press / Squat', 3, 8], ['Bodyweight Squat', 3, 8], ['Wall Sit', 2, 1]),
          mkEx('mon-f-4', ['Jump Squat', 3, 8], ['Jump Squat', 3, 8], ['Walking Pad (30 min)', 1, 1]),
        ],
        notes: 'Core 3×/week day. Toggle Gym / Home / Swap per move.',
      },
      low: {
        label: 'Low Energy · 1 Round + Walk',
        duration: '30–35 min',
        exercises: [
          mkEx('mon-l-1', ['Box Squat', 1, 10], ['Dumbbell Box Squats', 1, 10], ['Glute Bridge', 2, 10]),
          mkEx('mon-l-2', ['Walking Pad (30 min)', 1, 1], ['Walking Pad (30 min)', 1, 1], ['Cat-Cow Stretch', 1, 10]),
        ],
      },
      quick: {
        label: 'Quick · Minimum Viable',
        duration: '15 min',
        exercises: [mkEx('mon-q-1', ['Dumbbell Box Squats', 1, 10], ['Bodyweight Squat', 1, 8], ['Walking Pad (15 min)', 1, 1])],
      },
    },
  },
  {
    day: 'Tuesday',
    focus: 'Cardio + Core',
    tiers: {
      full: {
        label: 'Full Energy · Core + Walk',
        duration: '45–60 min',
        exercises: [
          mkEx('tue-f-1', ['Hanging Leg Raises', 3, 10], ['Laying Leg Raises', 3, 10], ['Dead Bug', 3, 10]),
          mkEx('tue-f-2', ['Cable Crunch', 3, 10], ['Crunches', 3, 10], ['Plank', 3, 1]),
          mkEx('tue-f-3', ['Dumbbell Overhead Marches', 3, 10], ['Dumbbell Overhead Marches', 3, 10], ['Bird Dog', 2, 10]),
          mkEx('tue-f-4', ['Mountain Climber', 3, 10], ['Mountain Climber', 3, 10], ['Walking Pad (30 min)', 1, 1]),
        ],
      },
      low: {
        label: 'Low Energy · 1 Round + Walk',
        duration: '30 min',
        exercises: [
          mkEx('tue-l-1', ['Laying Leg Raises', 1, 10], ['Laying Leg Raises', 1, 10], ['Walking Pad (30 min)', 1, 1]),
        ],
      },
      quick: {
        label: 'Quick · Minimum Viable',
        duration: '10–15 min',
        exercises: [mkEx('tue-q-1', ['Walking Pad (15 min)', 1, 1], ['Walking Pad (15 min)', 1, 1], ['Core Stretch', 1, 1])],
      },
    },
  },
  {
    day: 'Wednesday',
    focus: 'Strength: Lower Body (Pull)',
    coreDay: true,
    tiers: {
      full: {
        label: 'Full Energy · Lower Pull + Walk',
        duration: '50–60 min',
        exercises: [
          mkEx('wed-f-1', ['Romanian Deadlift', 3, 10], ['Dumbbell RDLs', 3, 10], ['Hip Thrust', 3, 10]),
          mkEx('wed-f-2', ['Barbell Deadlift', 3, 10], ['Barbell Deadlift', 3, 10], ['Hamstring Walkout', 2, 8]),
          mkEx('wed-f-3', ['Barbell Sumo Deadlift', 3, 8], ['Barbell Sumo Deadlift', 3, 8], ['Glute Bridge', 3, 12]),
          mkEx('wed-f-4', ['Good Morning', 3, 8], ['Good Morning', 3, 8], ['Walking Pad (30 min)', 1, 1]),
        ],
        notes: 'Core 3×/week day.',
      },
      low: {
        label: 'Low Energy · Light Pull + Walk',
        duration: '30–35 min',
        exercises: [
          mkEx('wed-l-1', ['Dumbbell RDLs', 1, 10], ['Dumbbell RDLs', 1, 10], ['Walking Pad (30 min)', 1, 1]),
        ],
      },
      quick: {
        label: 'Quick · Minimum Viable',
        duration: '15 min',
        exercises: [mkEx('wed-q-1', ['Dumbbell Clamshells', 1, 10], ['Dumbbell Clamshells', 1, 10], ['Walking Pad (15 min)', 1, 1])],
      },
    },
  },
  {
    day: 'Thursday',
    focus: 'Cardio + Upper Body',
    tiers: {
      full: {
        label: 'Full Energy · Upper Body + Walk',
        duration: '50–60 min',
        exercises: [
          mkEx('thu-f-1', ['Cable / DB Curl', 3, 8], ['Dumbbell Curl', 3, 8], ['Band Curl', 2, 12]),
          mkEx('thu-f-2', ['Machine / DB Chest Press', 3, 8], ['Dumbbell Bench Press', 3, 8], ['Incline Push-Up', 2, 10]),
          mkEx('thu-f-3', ['Dumbbell Front Raise', 3, 8], ['Dumbbell Front Raise', 3, 8], ['Lateral Raise', 2, 12]),
          mkEx('thu-f-4', ['Incline Chest Fly', 3, 8], ['Dumbbell Incline Chest Fly', 3, 8], ['Walking Pad (45 min)', 1, 1]),
        ],
      },
      low: {
        label: 'Low Energy · 1 Round + Walk',
        duration: '30–45 min',
        exercises: [
          mkEx('thu-l-1', ['Dumbbell Bench Press', 1, 8], ['Dumbbell Bench Press', 1, 8], ['Walking Pad (30 min)', 1, 1]),
        ],
      },
      quick: {
        label: 'Quick · Minimum Viable',
        duration: '15 min',
        exercises: [mkEx('thu-q-1', ['Walking Pad (15 min)', 1, 1], ['Walking Pad (15 min)', 1, 1], ['Shoulder Rolls', 1, 10])],
      },
    },
  },
  {
    day: 'Friday',
    focus: 'Strength: Lower Body (Mixed)',
    coreDay: true,
    tiers: {
      full: {
        label: 'Full Energy · Lower Mixed + Walk',
        duration: '50–60 min',
        exercises: [
          mkEx('fri-f-1', ['Barbell Sumo Deadlift', 3, 10], ['Barbell Sumo Deadlift', 3, 10], ['Sumo Squat', 3, 10]),
          mkEx('fri-f-2', ['Dumbbell RDLs', 3, 10], ['Dumbbell RDLs', 3, 10], ['Glute Bridge', 3, 12]),
          mkEx('fri-f-3', ['Dumbbell Step Up', 3, 8], ['Dumbbell Step Up', 3, 8], ['Walking Pad (30 min)', 1, 1]),
          mkEx('fri-f-4', ['Good Morning', 3, 8], ['Good Morning', 3, 8], ['Hip Openers', 2, 10]),
        ],
        notes: 'Core 3×/week day.',
      },
      low: {
        label: 'Low Energy · 1 Round + Walk',
        duration: '30 min',
        exercises: [
          mkEx('fri-l-1', ['Dumbbell RDLs', 1, 10], ['Dumbbell RDLs', 1, 10], ['Walking Pad (30 min)', 1, 1]),
        ],
      },
      quick: {
        label: 'Quick · Minimum Viable',
        duration: '15 min',
        exercises: [mkEx('fri-q-1', ['Dumbbell Clamshells', 1, 10], ['Dumbbell Clamshells', 1, 10], ['Walking Pad (10 min)', 1, 1])],
      },
    },
  },
  {
    day: 'Saturday',
    focus: 'Active Recovery: Cardio + Pilates',
    tiers: {
      full: {
        label: 'Full Energy · Pilates + Walk',
        duration: '45–60 min',
        exercises: [
          mkEx('sat-f-1', ['Toe Taps', 1, 10], ['Toe Taps', 1, 10], ['Pilates Flow', 1, 1]),
          mkEx('sat-f-2', ['Walking Pad (45 min)', 1, 1], ['Walking Pad (45 min)', 1, 1], ['Walking Pad (30 min)', 1, 1]),
        ],
      },
      low: {
        label: 'Low Energy · Walking Pad',
        duration: '30 min',
        exercises: [mkEx('sat-l-1', ['Walking Pad (30 min)', 1, 1], ['Walking Pad (30 min)', 1, 1], ['Stretch', 1, 1])],
      },
      quick: {
        label: 'Quick · Minimum Viable',
        duration: '10–15 min',
        exercises: [mkEx('sat-q-1', ['Toe Taps', 1, 10], ['Toe Taps', 1, 10], ['Walking Pad (10 min)', 1, 1])],
      },
    },
  },
];

const VERSION_LABELS: Record<ExerciseVersionKey, string> = {
  gym: 'Gym',
  home: 'Home',
  swap: 'Swap',
};

const TIER_META: Record<EnergyTier, { label: string; hint: string }> = {
  full: { label: 'Full Energy', hint: 'Full sets + walking pad' },
  low: { label: 'Low Energy', hint: '1 round / lighter volume + walk' },
  quick: { label: 'Quick (10–15 min)', hint: 'Minimum viable daily movement' },
};

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function appendStrengthSession(entry: {
  exercise: string;
  sets: number;
  reps: number;
  weight: number;
  unit: 'lb' | 'kg';
}) {
  try {
    const raw = localStorage.getItem(WORKOUT_SESSIONS_KEY);
    const list = raw ? JSON.parse(raw) : [];
    const next = Array.isArray(list) ? list : [];
    next.unshift({
      id: `fr-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      date: todayIso(),
      exercise: entry.exercise,
      sets: entry.sets,
      reps: entry.reps,
      weight: entry.weight,
      unit: entry.unit,
      source: 'fitness-routine',
    });
    localStorage.setItem(WORKOUT_SESSIONS_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
}

export default function FitnessRoutine({ onSendToWorkoutLog, onGoToHealthCenter }: Props) {
  const [routine, setRoutine] = useState<DayRoutine[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_ROUTINE);
      if (!saved) return DEFAULT_WEEKLY_ROUTINE;
      const parsed = JSON.parse(saved);
      return Array.isArray(parsed) && parsed.length === 7 ? parsed : DEFAULT_WEEKLY_ROUTINE;
    } catch {
      return DEFAULT_WEEKLY_ROUTINE;
    }
  });

  const [goals, setGoals] = useState<FitnessGoals>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_GOALS);
      return saved ? JSON.parse(saved) : DEFAULT_GOALS;
    } catch {
      return DEFAULT_GOALS;
    }
  });

  const [energyTier, setEnergyTier] = useState<EnergyTier>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_TIER) as EnergyTier | null;
      return saved === 'full' || saved === 'low' || saved === 'quick' ? saved : 'full';
    } catch {
      return 'full';
    }
  });

  const [versionsByExercise, setVersionsByExercise] = useState<Record<string, ExerciseVersionKey>>({});
  const [loggedKeys, setLoggedKeys] = useState<Record<string, boolean>>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_LOGGED_TODAY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed?.date === todayIso() && parsed?.items ? parsed.items : {};
    } catch {
      return {};
    }
  });

  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newHomeName, setNewHomeName] = useState('');
  const [newSwapName, setNewSwapName] = useState('');
  const [newSets, setNewSets] = useState('3');
  const [newReps, setNewReps] = useState('10');

  const todayName = new Date().toLocaleDateString('en-US', { weekday: 'long' });
  const [selectedDay, setSelectedDay] = useState<string>(
    DEFAULT_WEEKLY_ROUTINE.some((d) => d.day === todayName) ? todayName : 'Monday'
  );

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_ROUTINE, JSON.stringify(routine));
    } catch {
      // ignore
    }
  }, [routine]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_GOALS, JSON.stringify(goals));
    } catch {
      // ignore
    }
  }, [goals]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_TIER, energyTier);
    } catch {
      // ignore
    }
  }, [energyTier]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_LOGGED_TODAY, JSON.stringify({ date: todayIso(), items: loggedKeys }));
    } catch {
      // ignore
    }
  }, [loggedKeys]);

  const activeDay = routine.find((d) => d.day === selectedDay) ?? routine[0];
  const activePlan = activeDay.tiers[energyTier];

  const sessionsLoggedCount = useMemo(() => {
    try {
      const raw = localStorage.getItem(WORKOUT_SESSIONS_KEY);
      const list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list.length : 0;
    } catch {
      return 0;
    }
  }, [loggedKeys]);

  const loggedTodayCount = Object.values(loggedKeys).filter(Boolean).length;

  const handleLogExercise = (ex: RoutineExercise, variantKey: ExerciseVersionKey) => {
    const v = ex.variants[variantKey];
    const payload = {
      exercise: v.name,
      sets: v.sets,
      reps: v.reps,
      weight: v.weight ?? 0,
      unit: v.unit ?? 'lb',
    };
    appendStrengthSession(payload);
    setLoggedKeys((prev) => ({ ...prev, [`${ex.id}:${variantKey}`]: true }));
    onSendToWorkoutLog?.(payload);
  };

  const handleAddExercise = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    const setsNum = Math.max(1, Number(newSets) || 3);
    const repsNum = Math.max(1, Number(newReps) || 10);
    const homeLabel = newHomeName.trim() || trimmed;
    const swapLabel = newSwapName.trim() || 'Walking Pad / Mobility';

    const created = mkEx(
      `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      [trimmed, setsNum, repsNum],
      [homeLabel, setsNum, repsNum],
      [swapLabel, 1, 1]
    );

    setRoutine((prev) =>
      prev.map((d) =>
        d.day === activeDay.day
          ? {
              ...d,
              tiers: {
                ...d.tiers,
                [energyTier]: {
                  ...d.tiers[energyTier],
                  exercises: [...d.tiers[energyTier].exercises, created],
                },
              },
            }
          : d
      )
    );

    setNewName('');
    setNewHomeName('');
    setNewSwapName('');
    setNewSets('3');
    setNewReps('10');
    setShowAddForm(false);
  };

  const handleDeleteExercise = (exerciseId: string) => {
    setRoutine((prev) =>
      prev.map((d) =>
        d.day === activeDay.day
          ? {
              ...d,
              tiers: {
                ...d.tiers,
                [energyTier]: {
                  ...d.tiers[energyTier],
                  exercises: d.tiers[energyTier].exercises.filter((ex) => ex.id !== exerciseId),
                },
              },
            }
          : d
      )
    );
  };

  const handleResetDay = () => {
    const fallback = DEFAULT_WEEKLY_ROUTINE.find((d) => d.day === activeDay.day);
    if (!fallback) return;
    setRoutine((prev) => prev.map((d) => (d.day === activeDay.day ? fallback : d)));
  };

  const kpis = [
    { label: '2027 Minimum', value: '3× / wk', sub: 'Mon · Wed · Fri core days' },
    { label: 'Logged Today', value: String(loggedTodayCount), sub: `${sessionsLoggedCount} total in log` },
    { label: 'Daily Steps', value: '10–12k', sub: 'Walking pad / Apple Watch' },
    { label: 'Goal Weight', value: '120–130 lb', sub: 'Long-term target' },
  ];

  return (
    <div style={{ display: 'grid', gap: '20px' }}>
      {/* Top KPIs + Goals */}
      <section
        aria-label="Fitness Goals and KPIs"
        style={{
          backgroundColor: 'var(--health-surface, #2a0d19)',
          border: '1px solid rgba(255, 255, 255, 0.14)',
          borderLeft: '4px solid #5c1d33',
          borderRadius: '14px',
          padding: '22px',
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '12px', marginBottom: '16px' }}>
          <div>
            <div style={{ fontSize: '11px', fontWeight: 600, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--muted)' }}>
              Fitness Routine · Overview
            </div>
            <h2 style={{ fontFamily: 'Georgia, "Times New Roman", serif', fontSize: '24px', fontWeight: 500, margin: '2px 0 0' }}>
              2027 Targets &amp; Routine
            </h2>
          </div>
          <a href={MUSCLE_WIKI_HOME} target="_blank" rel="noreferrer" className="btn" style={{ textDecoration: 'none', fontSize: '12px' }}>
            MuscleWiki (Female Model) ↗
          </a>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '12px', marginBottom: '16px' }}>
          {kpis.map((k) => (
            <div
              key={k.label}
              style={{
                backgroundColor: 'var(--health-inset, #411629)',
                border: '1px solid rgba(255, 255, 255, 0.14)',
                borderRadius: '10px',
                padding: '14px',
              }}
            >
              <div style={{ fontSize: '12px', color: 'var(--muted)' }}>{k.label}</div>
              <div style={{ fontSize: '22px', fontWeight: 600, marginTop: '4px' }}>{k.value}</div>
              <div style={{ fontSize: '11px', color: 'var(--muted)', marginTop: '2px' }}>{k.sub}</div>
            </div>
          ))}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '12px' }}>
          <label style={{ display: 'grid', gap: '6px', fontSize: '12px', color: 'var(--muted)' }}>
            SHORT-TERM GOAL
            <textarea
              value={goals.shortTerm}
              onChange={(e) => setGoals((g) => ({ ...g, shortTerm: e.target.value }))}
              rows={2}
              style={{
                backgroundColor: 'var(--health-inset, #411629)',
                border: '1px solid rgba(255, 255, 255, 0.14)',
                color: 'var(--ink)',
                borderRadius: '6px',
                padding: '10px 12px',
                resize: 'vertical',
              }}
            />
          </label>
          <label style={{ display: 'grid', gap: '6px', fontSize: '12px', color: 'var(--muted)' }}>
            LONG-TERM GOAL
            <textarea
              value={goals.longTerm}
              onChange={(e) => setGoals((g) => ({ ...g, longTerm: e.target.value }))}
              rows={2}
              style={{
                backgroundColor: 'var(--health-inset, #411629)',
                border: '1px solid rgba(255, 255, 255, 0.14)',
                color: 'var(--ink)',
                borderRadius: '6px',
                padding: '10px 12px',
                resize: 'vertical',
              }}
            />
          </label>
        </div>
      </section>

      {/* Schedule + 3 Exercise Versions + Add/Delete + Auto-Log */}
      <section
        aria-label="Workout Schedule"
        style={{
          backgroundColor: 'var(--health-surface, #2a0d19)',
          border: '1px solid rgba(255, 255, 255, 0.14)',
          borderLeft: '4px solid #5c1d33',
          borderRadius: '14px',
          padding: '22px',
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '12px', marginBottom: '14px' }}>
          <div>
            <div style={{ fontSize: '11px', fontWeight: 600, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--muted)' }}>
              {activeDay.coreDay ? 'Core 3×/Week Day' : 'Optional / Recovery'} · Gym or Home
            </div>
            <h2 style={{ fontFamily: 'Georgia, "Times New Roman", serif', fontSize: '24px', fontWeight: 500, margin: '2px 0 0' }}>
              {activeDay.day} · {activeDay.focus}
            </h2>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            {(['full', 'low', 'quick'] as EnergyTier[]).map((tier) => {
              const active = energyTier === tier;
              return (
                <button
                  key={tier}
                  type="button"
                  onClick={() => setEnergyTier(tier)}
                  title={TIER_META[tier].hint}
                  style={{
                    padding: '8px 12px',
                    borderRadius: '6px',
                    fontSize: '12px',
                    fontWeight: 600,
                    backgroundColor: active ? 'var(--btn-bg, #912e52)' : 'var(--health-inset, #411629)',
                    color: active ? 'var(--btn-ink, #fff7ed)' : 'var(--ink)',
                    border: '1px solid rgba(255, 255, 255, 0.14)',
                  }}
                >
                  {TIER_META[tier].label}
                </button>
              );
            })}
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
            {routine.map((d) => {
              const isSelected = d.day === selectedDay;
              return (
                <button
                  key={d.day}
                  type="button"
                  onClick={() => setSelectedDay(d.day)}
                  style={{
                    padding: '6px 10px',
                    borderRadius: '6px',
                    fontSize: '12px',
                    backgroundColor: isSelected ? 'var(--btn-bg, #912e52)' : 'transparent',
                    color: isSelected ? 'var(--btn-ink, #fff7ed)' : 'var(--muted)',
                    border: '1px solid rgba(255, 255, 255, 0.14)',
                  }}
                >
                  {d.day.slice(0, 3)}{d.coreDay ? ' •' : ''}
                </button>
              );
            })}
          </div>

          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              type="button"
              className="btn"
              onClick={() => setShowAddForm((v) => !v)}
              style={{ fontSize: '12px', padding: '6px 10px' }}
            >
              {showAddForm ? 'Cancel' : '+ Add Workout'}
            </button>
            <button
              type="button"
              onClick={handleResetDay}
              style={{
                fontSize: '12px',
                padding: '6px 10px',
                borderRadius: '6px',
                backgroundColor: 'transparent',
                color: 'var(--muted)',
                border: '1px solid rgba(255, 255, 255, 0.14)',
              }}
            >
              Reset Day
            </button>
          </div>
        </div>

        {showAddForm && (
          <form
            onSubmit={handleAddExercise}
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
              gap: '10px',
              marginBottom: '14px',
              padding: '14px',
              borderRadius: '8px',
              backgroundColor: 'var(--health-inset, #411629)',
              border: '1px solid rgba(255, 255, 255, 0.14)',
            }}
          >
            <input
              type="text"
              placeholder="Gym exercise (required)"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              required
              style={{ padding: '8px 10px', borderRadius: '6px', border: '1px solid rgba(255,255,255,0.14)', background: 'rgba(0,0,0,0.2)', color: 'var(--ink)' }}
            />
            <input
              type="text"
              placeholder="Home version (optional)"
              value={newHomeName}
              onChange={(e) => setNewHomeName(e.target.value)}
              style={{ padding: '8px 10px', borderRadius: '6px', border: '1px solid rgba(255,255,255,0.14)', background: 'rgba(0,0,0,0.2)', color: 'var(--ink)' }}
            />
            <input
              type="text"
              placeholder="Swap / low-impact (optional)"
              value={newSwapName}
              onChange={(e) => setNewSwapName(e.target.value)}
              style={{ padding: '8px 10px', borderRadius: '6px', border: '1px solid rgba(255,255,255,0.14)', background: 'rgba(0,0,0,0.2)', color: 'var(--ink)' }}
            />
            <input
              type="number"
              min={1}
              placeholder="Sets"
              value={newSets}
              onChange={(e) => setNewSets(e.target.value)}
              style={{ padding: '8px 10px', borderRadius: '6px', border: '1px solid rgba(255,255,255,0.14)', background: 'rgba(0,0,0,0.2)', color: 'var(--ink)' }}
            />
            <input
              type="number"
              min={1}
              placeholder="Reps"
              value={newReps}
              onChange={(e) => setNewReps(e.target.value)}
              style={{ padding: '8px 10px', borderRadius: '6px', border: '1px solid rgba(255,255,255,0.14)', background: 'rgba(0,0,0,0.2)', color: 'var(--ink)' }}
            />
            <button type="submit" className="btn" style={{ fontSize: '12px', padding: '8px 12px' }}>
              Save to {activeDay.day.slice(0, 3)}
            </button>
          </form>
        )}

        <div
          style={{
            backgroundColor: 'var(--health-inset, #411629)',
            border: '1px solid rgba(255, 255, 255, 0.14)',
            borderRadius: '8px',
            padding: '16px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', flexWrap: 'wrap', gap: '8px' }}>
            <div style={{ fontSize: '14px', fontWeight: 600 }}>{activePlan.label}</div>
            <div style={{ fontSize: '12px', color: 'var(--muted)' }}>Estimated time: {activePlan.duration}</div>
          </div>

          <div style={{ display: 'grid', gap: '10px' }}>
            {activePlan.exercises.map((ex) => {
              const vKey: ExerciseVersionKey = versionsByExercise[ex.id] ?? 'home';
              const v = ex.variants[vKey];
              const isLogged = Boolean(loggedKeys[`${ex.id}:${vKey}`]);

              return (
                <div
                  key={ex.id}
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '10px',
                    padding: '12px',
                    borderRadius: '6px',
                    border: '1px solid rgba(255, 255, 255, 0.10)',
                    backgroundColor: 'rgba(0, 0, 0, 0.14)',
                  }}
                >
                  <div style={{ minWidth: '210px' }}>
                    <div style={{ fontSize: '14px', fontWeight: 600 }}>{v.name}</div>
                    <div style={{ fontSize: '12px', color: 'var(--muted)' }}>
                      {v.sets} sets × {v.reps} reps ·{' '}
                      <a href={v.muscleWikiUrl ?? MUSCLE_WIKI_HOME} target="_blank" rel="noreferrer" style={{ color: 'inherit', textDecoration: 'underline' }}>
                        MuscleWiki
                      </a>
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px' }}>
                    {(['gym', 'home', 'swap'] as ExerciseVersionKey[]).map((k) => {
                      const active = vKey === k;
                      return (
                        <button
                          key={k}
                          type="button"
                          onClick={() => setVersionsByExercise((prev) => ({ ...prev, [ex.id]: k }))}
                          style={{
                            padding: '5px 8px',
                            borderRadius: '5px',
                            fontSize: '11px',
                            fontWeight: 600,
                            backgroundColor: active ? 'rgba(255, 255, 255, 0.18)' : 'transparent',
                            color: active ? 'var(--ink)' : 'var(--muted)',
                            border: '1px solid rgba(255, 255, 255, 0.14)',
                          }}
                        >
                          {VERSION_LABELS[k]}
                        </button>
                      );
                    })}

                    <button
                      type="button"
                      onClick={() => handleLogExercise(ex, vKey)}
                      className="btn"
                      style={{ fontSize: '12px', padding: '6px 10px' }}
                    >
                      {isLogged ? 'Logged ✓ (Log Again)' : '+ Log to Strength Log'}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDeleteExercise(ex.id)}
                      aria-label={`Delete ${v.name}`}
                      style={{
                        padding: '6px 8px',
                        borderRadius: '6px',
                        fontSize: '12px',
                        backgroundColor: 'transparent',
                        color: 'var(--muted)',
                        border: '1px solid rgba(255, 255, 255, 0.14)',
                      }}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {activePlan.notes && (
            <div style={{ fontSize: '12px', color: 'var(--muted)', marginTop: '12px' }}>Note: {activePlan.notes}</div>
          )}

          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '10px',
              marginTop: '16px',
              paddingTop: '12px',
              borderTop: '1px solid rgba(255, 255, 255, 0.10)',
            }}
          >
            <div style={{ fontSize: '12px', color: 'var(--muted)' }}>
              Apple Watch tracks duration, active calories &amp; heart rate automatically via Apple Health sync.
            </div>
            {onGoToHealthCenter && (
              <button type="button" className="btn" onClick={onGoToHealthCenter} style={{ fontSize: '12px', padding: '6px 10px' }}>
                View Workout &amp; Strength Progression →
              </button>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}

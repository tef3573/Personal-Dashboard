import React, { useEffect, useState } from 'react';

export type EnergyTier = 'full' | 'low' | 'quick';

export interface RoutineExercise {
  id: string;
  name: string;
  sets: number;
  reps: number;
  weight?: number;
  unit?: 'lb' | 'kg';
  muscleWikiUrl?: string;
}

export interface DayRoutine {
  day: string;
  focus: string;
  tiers: Record<EnergyTier, {
    label: string;
    duration: string;
    exercises: RoutineExercise[];
    notes?: string;
  }>;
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

const STORAGE_KEY_GOALS = 'mv_fitness_goals_v1';
const STORAGE_KEY_TIER = 'mv_fitness_energy_tier_v1';

const DEFAULT_GOALS: FitnessGoals = {
  shortTerm: 'Complete 4+ workouts/week for the next 12 weeks and stay consistent with daily movement.',
  longTerm: 'Build sustainable strength, improve body composition, and maintain PCOS-friendly recovery.',
};

const MUSCLE_WIKI_HOME = 'https://musclewiki.com/?model=f';

const WEEKLY_ROUTINE: DayRoutine[] = [
  {
    day: 'Monday',
    focus: 'Lower Body & Glutes',
    tiers: {
      full: {
        label: 'Full Energy · Strength',
        duration: '45–55 min',
        exercises: [
          { id: 'mon-f-1', name: 'Goblet Squat', sets: 3, reps: 10, weight: 0, unit: 'lb', muscleWikiUrl: MUSCLE_WIKI_HOME },
          { id: 'mon-f-2', name: 'Romanian Deadlift', sets: 3, reps: 10, weight: 0, unit: 'lb', muscleWikiUrl: MUSCLE_WIKI_HOME },
          { id: 'mon-f-3', name: 'Hip Thrust', sets: 3, reps: 12, weight: 0, unit: 'lb', muscleWikiUrl: MUSCLE_WIKI_HOME },
        ],
      },
      low: {
        label: 'Low Energy · Controlled',
        duration: '25–30 min',
        exercises: [
          { id: 'mon-l-1', name: 'Bodyweight Squat', sets: 2, reps: 12, weight: 0, unit: 'lb', muscleWikiUrl: MUSCLE_WIKI_HOME },
          { id: 'mon-l-2', name: 'Glute Bridge', sets: 3, reps: 12, weight: 0, unit: 'lb', muscleWikiUrl: MUSCLE_WIKI_HOME },
        ],
      },
      quick: {
        label: 'Quick · Minimum Viable',
        duration: '10–15 min',
        exercises: [
          { id: 'mon-q-1', name: 'Incline Walk / Mobility', sets: 1, reps: 1, weight: 0, unit: 'lb', muscleWikiUrl: MUSCLE_WIKI_HOME },
        ],
        notes: 'Track as Outdoor/Indoor Walk on Apple Watch to keep your daily streak.',
      },
    },
  },
  {
    day: 'Tuesday',
    focus: 'Upper Body Push',
    tiers: {
      full: {
        label: 'Full Energy · Strength',
        duration: '40–50 min',
        exercises: [
          { id: 'tue-f-1', name: 'Dumbbell Chest Press', sets: 3, reps: 10, weight: 0, unit: 'lb', muscleWikiUrl: MUSCLE_WIKI_HOME },
          { id: 'tue-f-2', name: 'Overhead Shoulder Press', sets: 3, reps: 10, weight: 0, unit: 'lb', muscleWikiUrl: MUSCLE_WIKI_HOME },
          { id: 'tue-f-3', name: 'Tricep Pushdown', sets: 3, reps: 12, weight: 0, unit: 'lb', muscleWikiUrl: MUSCLE_WIKI_HOME },
        ],
      },
      low: {
        label: 'Low Energy · Controlled',
        duration: '20–30 min',
        exercises: [
          { id: 'tue-l-1', name: 'Incline Push-Up', sets: 2, reps: 10, weight: 0, unit: 'lb', muscleWikiUrl: MUSCLE_WIKI_HOME },
          { id: 'tue-l-2', name: 'Lateral Raise', sets: 2, reps: 12, weight: 0, unit: 'lb', muscleWikiUrl: MUSCLE_WIKI_HOME },
        ],
      },
      quick: {
        label: 'Quick · Minimum Viable',
        duration: '10 min',
        exercises: [
          { id: 'tue-q-1', name: 'Upper Body Stretch & Posture Flow', sets: 1, reps: 1, weight: 0, unit: 'lb', muscleWikiUrl: MUSCLE_WIKI_HOME },
        ],
      },
    },
  },
  {
    day: 'Wednesday',
    focus: 'Core & Active Recovery',
    tiers: {
      full: {
        label: 'Full Energy · Core + Cardio',
        duration: '35–45 min',
        exercises: [
          { id: 'wed-f-1', name: 'Dead Bug', sets: 3, reps: 10, weight: 0, unit: 'lb', muscleWikiUrl: MUSCLE_WIKI_HOME },
          { id: 'wed-f-2', name: 'Plank', sets: 3, reps: 1, weight: 0, unit: 'lb', muscleWikiUrl: MUSCLE_WIKI_HOME },
        ],
        notes: 'Pair with 20 min Zone 2 walk or cycle tracked on Apple Watch.',
      },
      low: {
        label: 'Low Energy · Mobility',
        duration: '20 min',
        exercises: [
          { id: 'wed-l-1', name: 'Cat-Cow & Hip Openers', sets: 2, reps: 10, weight: 0, unit: 'lb', muscleWikiUrl: MUSCLE_WIKI_HOME },
        ],
      },
      quick: {
        label: 'Quick · Minimum Viable',
        duration: '10 min',
        exercises: [
          { id: 'wed-q-1', name: 'Easy Walk', sets: 1, reps: 1, weight: 0, unit: 'lb', muscleWikiUrl: MUSCLE_WIKI_HOME },
        ],
      },
    },
  },
  {
    day: 'Thursday',
    focus: 'Upper Body Pull',
    tiers: {
      full: {
        label: 'Full Energy · Strength',
        duration: '40–50 min',
        exercises: [
          { id: 'thu-f-1', name: 'Lat Pulldown', sets: 3, reps: 10, weight: 0, unit: 'lb', muscleWikiUrl: MUSCLE_WIKI_HOME },
          { id: 'thu-f-2', name: 'Seated Cable Row', sets: 3, reps: 10, weight: 0, unit: 'lb', muscleWikiUrl: MUSCLE_WIKI_HOME },
          { id: 'thu-f-3', name: 'Bicep Curl', sets: 3, reps: 12, weight: 0, unit: 'lb', muscleWikiUrl: MUSCLE_WIKI_HOME },
        ],
      },
      low: {
        label: 'Low Energy · Controlled',
        duration: '20–30 min',
        exercises: [
          { id: 'thu-l-1', name: 'Band Pull-Apart', sets: 3, reps: 12, weight: 0, unit: 'lb', muscleWikiUrl: MUSCLE_WIKI_HOME },
          { id: 'thu-l-2', name: 'Dumbbell Row', sets: 2, reps: 10, weight: 0, unit: 'lb', muscleWikiUrl: MUSCLE_WIKI_HOME },
        ],
      },
      quick: {
        label: 'Quick · Minimum Viable',
        duration: '10 min',
        exercises: [
          { id: 'thu-q-1', name: 'Thoracic Mobility Flow', sets: 1, reps: 1, weight: 0, unit: 'lb', muscleWikiUrl: MUSCLE_WIKI_HOME },
        ],
      },
    },
  },
  {
    day: 'Friday',
    focus: 'Full Body Conditioning',
    tiers: {
      full: {
        label: 'Full Energy · Full Body',
        duration: '45 min',
        exercises: [
          { id: 'fri-f-1', name: 'Reverse Lunge', sets: 3, reps: 10, weight: 0, unit: 'lb', muscleWikiUrl: MUSCLE_WIKI_HOME },
          { id: 'fri-f-2', name: 'Dumbbell Romanian Deadlift', sets: 3, reps: 10, weight: 0, unit: 'lb', muscleWikiUrl: MUSCLE_WIKI_HOME },
          { id: 'fri-f-3', name: 'Push-Up', sets: 3, reps: 8, weight: 0, unit: 'lb', muscleWikiUrl: MUSCLE_WIKI_HOME },
        ],
      },
      low: {
        label: 'Low Energy · Light Circuit',
        duration: '20–25 min',
        exercises: [
          { id: 'fri-l-1', name: 'Step-Up', sets: 2, reps: 10, weight: 0, unit: 'lb', muscleWikiUrl: MUSCLE_WIKI_HOME },
          { id: 'fri-l-2', name: 'Wall Push-Up', sets: 2, reps: 10, weight: 0, unit: 'lb', muscleWikiUrl: MUSCLE_WIKI_HOME },
        ],
      },
      quick: {
        label: 'Quick · Minimum Viable',
        duration: '10–15 min',
        exercises: [
          { id: 'fri-q-1', name: 'Brisk Walk', sets: 1, reps: 1, weight: 0, unit: 'lb', muscleWikiUrl: MUSCLE_WIKI_HOME },
        ],
      },
    },
  },
  {
    day: 'Saturday',
    focus: 'Glutes & Steady Cardio',
    tiers: {
      full: {
        label: 'Full Energy · Endurance + Glutes',
        duration: '45 min',
        exercises: [
          { id: 'sat-f-1', name: 'Step-Up', sets: 3, reps: 10, weight: 0, unit: 'lb', muscleWikiUrl: MUSCLE_WIKI_HOME },
          { id: 'sat-f-2', name: 'Glute Kickback', sets: 3, reps: 12, weight: 0, unit: 'lb', muscleWikiUrl: MUSCLE_WIKI_HOME },
        ],
      },
      low: {
        label: 'Low Energy · Zone 2 Walk',
        duration: '25–30 min',
        exercises: [
          { id: 'sat-l-1', name: 'Outdoor / Treadmill Walk', sets: 1, reps: 1, weight: 0, unit: 'lb', muscleWikiUrl: MUSCLE_WIKI_HOME },
        ],
      },
      quick: {
        label: 'Quick · Minimum Viable',
        duration: '10 min',
        exercises: [
          { id: 'sat-q-1', name: 'Full Body Stretch', sets: 1, reps: 1, weight: 0, unit: 'lb', muscleWikiUrl: MUSCLE_WIKI_HOME },
        ],
      },
    },
  },
  {
    day: 'Sunday',
    focus: 'Rest, Mobility & Prep',
    tiers: {
      full: {
        label: 'Full Energy · Active Recovery',
        duration: '30–40 min',
        exercises: [
          { id: 'sun-f-1', name: 'Long Walk or Yoga Flow', sets: 1, reps: 1, weight: 0, unit: 'lb', muscleWikiUrl: MUSCLE_WIKI_HOME },
        ],
      },
      low: {
        label: 'Low Energy · Gentle Stretch',
        duration: '15–20 min',
        exercises: [
          { id: 'sun-l-1', name: 'Hip & Spine Mobility', sets: 1, reps: 1, weight: 0, unit: 'lb', muscleWikiUrl: MUSCLE_WIKI_HOME },
        ],
      },
      quick: {
        label: 'Quick · Minimum Viable',
        duration: '5–10 min',
        exercises: [
          { id: 'sun-q-1', name: 'Deep Breathing & Light Stretch', sets: 1, reps: 1, weight: 0, unit: 'lb', muscleWikiUrl: MUSCLE_WIKI_HOME },
        ],
      },
    },
  },
];

const TIER_META: Record<EnergyTier, { label: string; hint: string }> = {
  full: { label: 'Full Energy', hint: 'Standard progressive overload' },
  low: { label: 'Low Energy', hint: 'Lighter volume & recovery pace' },
  quick: { label: 'Quick (10–15 min)', hint: 'Minimum viable daily movement' },
};

export default function FitnessRoutine({ onSendToWorkoutLog, onGoToHealthCenter }: Props) {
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

  const todayName = new Date().toLocaleDateString('en-US', { weekday: 'long' });
  const [selectedDay, setSelectedDay] = useState<string>(
    WEEKLY_ROUTINE.some((d) => d.day === todayName) ? todayName : 'Monday'
  );

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_GOALS, JSON.stringify(goals));
    } catch {
      // ignore storage errors
    }
  }, [goals]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_TIER, energyTier);
    } catch {
      // ignore storage errors
    }
  }, [energyTier]);

  const activeDay = WEEKLY_ROUTINE.find((d) => d.day === selectedDay) ?? WEEKLY_ROUTINE[0];
  const activePlan = activeDay.tiers[energyTier];

  return (
    <div style={{ display: 'grid', gap: '20px' }}>
      {/* Goals Card */}
      <section
        aria-label="Fitness Goals"
        style={{
          backgroundColor: 'var(--health-surface, #2a0d19)',
          border: '1px solid rgba(255, 255, 255, 0.14)',
          borderLeft: '4px solid #5c1d33',
          borderRadius: '14px',
          padding: '22px',
        }}
      >
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '12px',
            marginBottom: '14px',
          }}
        >
          <div>
            <div style={{ fontSize: '11px', fontWeight: 600, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--muted)' }}>
              Fitness Routine · Planning
            </div>
            <h2 style={{ fontFamily: 'Georgia, "Times New Roman", serif', fontSize: '24px', fontWeight: 500, margin: '2px 0 0' }}>
              Short-Term &amp; Long-Term Goals
            </h2>
          </div>
          <a
            href={MUSCLE_WIKI_HOME}
            target="_blank"
            rel="noreferrer"
            className="btn"
            style={{ textDecoration: 'none', fontSize: '12px' }}
          >
            Open MuscleWiki (Female Model) ↗
          </a>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '14px' }}>
          <label style={{ display: 'grid', gap: '6px', fontSize: '12px', color: 'var(--muted)' }}>
            SHORT-TERM GOAL (12 WEEKS)
            <textarea
              value={goals.shortTerm}
              onChange={(e) => setGoals((g) => ({ ...g, shortTerm: e.target.value }))}
              rows={3}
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
              rows={3}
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

      {/* Energy Tier Selector + Weekly Schedule */}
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
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '12px',
            marginBottom: '16px',
          }}
        >
          <div>
            <div style={{ fontSize: '11px', fontWeight: 600, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--muted)' }}>
              Capacity-Based Split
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
                  style={{
                    padding: '8px 12px',
                    borderRadius: '6px',
                    fontSize: '12px',
                    fontWeight: 600,
                    backgroundColor: active ? 'var(--btn-bg, #912e52)' : 'var(--health-inset, #411629)',
                    color: active ? 'var(--btn-ink, #fff7ed)' : 'var(--ink)',
                    border: '1px solid rgba(255, 255, 255, 0.14)',
                  }}
                  title={TIER_META[tier].hint}
                >
                  {TIER_META[tier].label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Day Pills */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '16px' }}>
          {WEEKLY_ROUTINE.map((d) => {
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
                {d.day.slice(0, 3)}
              </button>
            );
          })}
        </div>

        {/* Active Plan Card */}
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
            {activePlan.exercises.map((ex) => (
              <div
                key={ex.id}
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '10px',
                  padding: '10px 12px',
                  borderRadius: '6px',
                  border: '1px solid rgba(255, 255, 255, 0.10)',
                  backgroundColor: 'rgba(0, 0, 0, 0.14)',
                }}
              >
                <div>
                  <div style={{ fontSize: '14px', fontWeight: 600 }}>{ex.name}</div>
                  <div style={{ fontSize: '12px', color: 'var(--muted)' }}>
                    {ex.sets} sets × {ex.reps} reps
                    {ex.muscleWikiUrl && (
                      <>
                        {' · '}
                        <a href={ex.muscleWikiUrl} target="_blank" rel="noreferrer" style={{ color: 'inherit', textDecoration: 'underline' }}>
                          MuscleWiki
                        </a>
                      </>
                    )}
                  </div>
                </div>

                {onSendToWorkoutLog && (
                  <button
                    type="button"
                    onClick={() =>
                      onSendToWorkoutLog({
                        exercise: ex.name,
                        sets: ex.sets,
                        reps: ex.reps,
                        weight: ex.weight ?? 0,
                        unit: ex.unit ?? 'lb',
                      })
                    }
                    className="btn"
                    style={{ fontSize: '12px', padding: '6px 10px' }}
                  >
                    + Send to Strength Log
                  </button>
                )}
              </div>
            ))}
          </div>

          {activePlan.notes && (
            <div style={{ fontSize: '12px', color: 'var(--muted)', marginTop: '12px' }}>
              Note: {activePlan.notes}
            </div>
          )}

          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '10px', marginTop: '16px', paddingTop: '12px', borderTop: '1px solid rgba(255, 255, 255, 0.10)' }}>
            <div style={{ fontSize: '12px', color: 'var(--muted)' }}>
              Apple Watch tracks duration, active calories &amp; heart rate automatically via Apple Health sync.
            </div>
            {onGoToHealthCenter && (
              <button type="button" className="btn" onClick={onGoToHealthCenter} style={{ fontSize: '12px', padding: '6px 10px' }}>
                Open Workout &amp; Strength Progression →
              </button>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}

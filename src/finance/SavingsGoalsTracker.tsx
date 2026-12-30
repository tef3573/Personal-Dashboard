import React, { useEffect, useState } from 'react';
import { dollarsToCents, formatCents } from './types';

export interface FinSavingsGoal {
  id: string;
  title: string;
  target_cents: number;
  current_cents: number;
  target_date: string | null;
  priority: 1 | 2 | 3;
  status: 'active' | 'paused' | 'completed';
}

const GOALS_KEY = 'mv_fin_savings_goals_v1';

function loadGoals(): FinSavingsGoal[] {
  try {
    const raw = localStorage.getItem(GOALS_KEY);
    if (raw) return JSON.parse(raw) as FinSavingsGoal[];
  } catch {
    // ignore storage errors
  }
  return [];
}

export const SavingsGoalsTracker: React.FC = () => {
  const [goals, setGoals] = useState<FinSavingsGoal[]>(() => loadGoals());
  const [title, setTitle] = useState('');
  const [targetInput, setTargetInput] = useState('');
  const [currentInput, setCurrentInput] = useState('0');
  const [targetDate, setTargetDate] = useState('');
  const [priority, setPriority] = useState<1 | 2 | 3>(2);

  useEffect(() => {
    try {
      localStorage.setItem(GOALS_KEY, JSON.stringify(goals));
    } catch {
      // ignore storage errors
    }
  }, [goals]);

  function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const targetCents = dollarsToCents(targetInput);
    if (!title.trim() || targetCents <= 0) return;
    const currentCents = Math.max(0, dollarsToCents(currentInput));
    const id =
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : String(Date.now());
    setGoals((prev) => [
      ...prev,
      {
        id,
        title: title.trim(),
        target_cents: targetCents,
        current_cents: currentCents,
        target_date: targetDate || null,
        priority,
        status: currentCents >= targetCents ? 'completed' : 'active',
      },
    ]);
    setTitle('');
    setTargetInput('');
    setCurrentInput('0');
    setTargetDate('');
  }

  function contribute(id: string, deltaCents: number) {
    setGoals((prev) =>
      prev.map((g) => {
        if (g.id !== id) return g;
        const nextCurrent = Math.max(0, g.current_cents + deltaCents);
        return {
          ...g,
          current_cents: nextCurrent,
          status: nextCurrent >= g.target_cents ? 'completed' : g.status,
        };
      })
    );
  }

  return (
    <section className="mv-card" aria-labelledby="fin-goals-heading">
      <div className="mv-card-header">
        <div>
          <h2 id="fin-goals-heading">Savings Goals</h2>
          <p className="mv-muted">Emergency fund, travel, and sinking funds (#113)</p>
        </div>
      </div>

      <form onSubmit={handleAdd} className="mv-form-grid" style={{ marginBottom: '1rem' }}>
        <input
          type="text"
          placeholder="Goal title (e.g. Emergency Fund)"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
        />
        <input
          type="text"
          inputMode="decimal"
          placeholder="Target ($)"
          value={targetInput}
          onChange={(e) => setTargetInput(e.target.value)}
          required
        />
        <input
          type="text"
          inputMode="decimal"
          placeholder="Starting saved ($)"
          value={currentInput}
          onChange={(e) => setCurrentInput(e.target.value)}
        />
        <input type="date" value={targetDate} onChange={(e) => setTargetDate(e.target.value)} />
        <select
          value={priority}
          onChange={(e) => setPriority(Number(e.target.value) as 1 | 2 | 3)}
          aria-label="Goal priority"
        >
          <option value={1}>P1 High</option>
          <option value={2}>P2 Medium</option>
          <option value={3}>P3 Low</option>
        </select>
        <button type="submit" className="mv-btn-primary">
          + Add Goal
        </button>
      </form>

      <div className="mv-table-wrap">
        <table className="mv-table">
          <thead>
            <tr>
              <th>Goal</th>
              <th>Target Date</th>
              <th style={{ textAlign: 'right' }}>Saved / Target</th>
              <th>Progress</th>
              <th style={{ textAlign: 'right' }}>Quick Add</th>
            </tr>
          </thead>
          <tbody>
            {goals.length === 0 ? (
              <tr>
                <td colSpan={5} className="mv-muted" style={{ textAlign: 'center', padding: '1rem' }}>
                  No savings goals yet.
                </td>
              </tr>
            ) : (
              goals.map((g) => {
                const pct = Math.min(100, Math.round((g.current_cents / g.target_cents) * 100));
                return (
                  <tr key={g.id}>
                    <td>
                      {g.title} <span className="mv-badge">P{g.priority}</span>
                    </td>
                    <td>{g.target_date ?? '—'}</td>
                    <td style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
                      {formatCents(g.current_cents)} / {formatCents(g.target_cents)}
                    </td>
                    <td>{pct}%</td>
                    <td style={{ textAlign: 'right' }}>
                      <button type="button" onClick={() => contribute(g.id, 10000)}>
                        +$100
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
};

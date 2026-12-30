import React, { useEffect, useState } from 'react';

export interface FinQuarterlyReview {
  id: string;
  year: number;
  quarter: 1 | 2 | 3 | 4;
  wins: string;
  lessons: string;
  next_quarter_focus: string;
}

const REVIEWS_KEY = 'mv_fin_quarterly_reviews_v1';

function loadReviews(): FinQuarterlyReview[] {
  try {
    const raw = localStorage.getItem(REVIEWS_KEY);
    if (raw) return JSON.parse(raw) as FinQuarterlyReview[];
  } catch {
    // ignore storage errors
  }
  return [];
}

export const QuarterlyReviewsTracker: React.FC = () => {
  const [reviews, setReviews] = useState<FinQuarterlyReview[]>(() => loadReviews());
  const [year, setYear] = useState(2027);
  const [quarter, setQuarter] = useState<1 | 2 | 3 | 4>(1);
  const [wins, setWins] = useState('');
  const [lessons, setLessons] = useState('');
  const [focus, setFocus] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem(REVIEWS_KEY, JSON.stringify(reviews));
    } catch {
      // ignore storage errors
    }
  }, [reviews]);

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const row: FinQuarterlyReview = {
      id: `${year}-Q${quarter}`,
      year,
      quarter,
      wins: wins.trim(),
      lessons: lessons.trim(),
      next_quarter_focus: focus.trim(),
    };
    setReviews((prev) => {
      const idx = prev.findIndex((r) => r.id === row.id);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = row;
        return copy;
      }
      return [row, ...prev];
    });
    setWins('');
    setLessons('');
    setFocus('');
  }

  return (
    <section className="mv-card" aria-labelledby="fin-reviews-heading">
      <div className="mv-card-header">
        <div>
          <h2 id="fin-reviews-heading">Quarterly Financial Reviews</h2>
          <p className="mv-muted">Wins, lessons, and next-quarter money focus (#117)</p>
        </div>
      </div>

      <form onSubmit={handleSave} className="mv-form-grid" style={{ marginBottom: '1rem' }}>
        <input
          type="number"
          value={year}
          onChange={(e) => setYear(Number(e.target.value))}
          aria-label="Review year"
        />
        <select
          value={quarter}
          onChange={(e) => setQuarter(Number(e.target.value) as 1 | 2 | 3 | 4)}
          aria-label="Quarter"
        >
          <option value={1}>Q1</option>
          <option value={2}>Q2</option>
          <option value={3}>Q3</option>
          <option value={4}>Q4</option>
        </select>
        <input
          type="text"
          placeholder="Key wins"
          value={wins}
          onChange={(e) => setWins(e.target.value)}
        />
        <input
          type="text"
          placeholder="Lessons learned"
          value={lessons}
          onChange={(e) => setLessons(e.target.value)}
        />
        <input
          type="text"
          placeholder="Next quarter focus"
          value={focus}
          onChange={(e) => setFocus(e.target.value)}
        />
        <button type="submit" className="mv-btn-primary">
          Save Review
        </button>
      </form>

      {reviews.length === 0 ? (
        <p className="mv-muted">No quarterly reviews saved yet.</p>
      ) : (
        <ul>
          {reviews.map((r) => (
            <li key={r.id}>
              <strong>
                {r.year} Q{r.quarter}:
              </strong>{' '}
              {r.wins || '—'} · <em>Focus:</em> {r.next_quarter_focus || '—'}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};

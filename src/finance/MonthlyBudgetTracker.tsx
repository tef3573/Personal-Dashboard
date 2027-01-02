import { localDay } from './insights';
import React, { useEffect, useState } from 'react';
import { toMonthStart } from './budgetTypes';
import { dollarsToCents, formatCents } from './types';
import { useFinanceBudgets } from './useFinanceBudgets';

export const MonthlyBudgetTracker: React.FC = () => {
  const todayYm = localDay().slice(0, 7);
  const [monthYm, setMonthYm] = useState(todayYm);
  const { expenseCategories, progressRows, totals, upsertBudget, deleteBudget } =
    useFinanceBudgets(monthYm);

  const [categoryId, setCategoryId] = useState('');
  const [limitInput, setLimitInput] = useState('');
  const [rollover, setRollover] = useState(false);

  useEffect(() => {
    if (!categoryId && expenseCategories.length > 0) {
      setCategoryId(expenseCategories[0].id);
    }
  }, [categoryId, expenseCategories]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!categoryId) return;
    const limitCents = dollarsToCents(limitInput);
    if (limitCents < 0) return;

    upsertBudget({
      category_id: categoryId,
      budget_month: toMonthStart(monthYm),
      limit_cents: limitCents,
      rollover,
    });
    setLimitInput('');
    setRollover(false);
  }

  return (
    <section className="mv-card" aria-labelledby="fin-budgets-heading">
      <div className="mv-card-header">
        <div>
          <h2 id="fin-budgets-heading">Monthly Budgets</h2>
          <p className="mv-muted">Posted spending updates automatically. Category limits are saved in this browser.</p>
        </div>
        <div className="mv-row">
          <input
            type="month"
            value={monthYm}
            onChange={(e) => setMonthYm(e.target.value || todayYm)}
            aria-label="Budget month" required
          />
        </div>
      </div>

      <div className="mv-grid-3" style={{ marginBottom: '1rem' }}>
        <div className="mv-stat">
          <span className="mv-muted">Budgeted</span>
          <strong>{formatCents(totals.budgetedCents)}</strong>
        </div>
        <div className="mv-stat">
          <span className="mv-muted">Spent within categories with limits</span>
          <strong>{formatCents(totals.spentCents)}</strong>
        </div>
        <div className="mv-stat">
          <span className="mv-muted">Remaining</span>
          <strong>{formatCents(totals.remainingCents)}</strong>
        </div>
      </div>

      <p>Spending without a category limit · <strong>{formatCents(totals.outside)}</strong></p>
      <form onSubmit={handleSubmit} className="mv-form-grid" style={{ marginBottom: '1.25rem' }}>
        <select
          value={categoryId}
          onChange={(e) => setCategoryId(e.target.value)}
          aria-label="Budget category"
        >
          {expenseCategories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <input
          type="text"
          inputMode="decimal"
          placeholder="Monthly limit (e.g. 500.00)"
          value={limitInput}
          onChange={(e) => setLimitInput(e.target.value)}
          required
          aria-label="Monthly budget limit in dollars"
        />
        <label className="mv-checkbox">
          <input
            type="checkbox"
            checked={rollover}
            onChange={(e) => setRollover(e.target.checked)}
          />
          Rollover unused
        </label>
        <button type="submit" className="mv-btn-primary">
          Save Budget
        </button>
      </form>

      <div className="mv-table-wrap">
        <table className="mv-table">
          <thead>
            <tr>
              <th>Category</th>
              <th style={{ textAlign: 'right' }}>Limit</th>
              <th style={{ textAlign: 'right' }}>Spent within categories with limits</th>
              <th style={{ textAlign: 'right' }}>Remaining</th>
              <th>Usage</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {progressRows.length === 0 ? (
              <tr>
                <td colSpan={6} className="mv-muted" style={{ textAlign: 'center', padding: '1rem' }}>
                  No budgets set for {monthYm} yet.
                </td>
              </tr>
            ) : (
              progressRows.map((row) => (
                <tr key={row.budget.id}>
                  <td>
                    {row.categoryName}
                    {row.rolloverInCents > 0 ? (
                      <span className="mv-badge">+{formatCents(row.rolloverInCents)} rollover</span>
                    ) : null}
                  </td>
                  <td style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
                    {formatCents(row.effectiveLimitCents)}
                  </td>
                  <td style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
                    {formatCents(row.spentCents)}
                  </td>
                  <td style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
                    {formatCents(row.remainingCents)}
                  </td>
                  <td>{row.utilizationPct}%</td>
                  <td style={{ textAlign: 'right' }}>
                    <button
                      type="button"
                      onClick={() => deleteBudget(row.budget.id)}
                      aria-label={`Delete ${row.categoryName} budget`}
                    >
                      ×
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
};

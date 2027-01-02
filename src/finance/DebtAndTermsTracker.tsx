import { debtTotals } from './insights';
import React, { useMemo, useState } from 'react';
import { formatBps, percentToBps } from './accountTermsTypes';
import { dollarsToCents, formatCents } from './types';
import { useAccountTerms } from './useAccountTerms';
import { useNetWorth } from './useNetWorth';

export const DebtAndTermsTracker: React.FC = () => {
  const { accounts } = useNetWorth();
  const debt = debtTotals(accounts);
  const { getTerms, upsertTerms } = useAccountTerms();

  const liabilityAccounts = useMemo(
    () =>
      accounts.filter(
        (a) =>
          a.is_liability ||
          a.account_type === 'credit_card' ||
          a.account_type === 'student_loan' ||
          a.account_type === 'auto_loan' ||
          a.account_type === 'other_liability'
      ),
    [accounts]
  );

  const [selectedId, setSelectedId] = useState(liabilityAccounts[0]?.id ?? '');
  const [aprInput, setAprInput] = useState('');
  const [limitInput, setLimitInput] = useState('');
  const [minPayInput, setMinPayInput] = useState('');
  const [dueDay, setDueDay] = useState('');
  const [servicer, setServicer] = useState('');
  const [repaymentPlan, setRepaymentPlan] = useState('');
  const [payoffDate, setPayoffDate] = useState('');

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const targetId = selectedId || liabilityAccounts[0]?.id;
    if (!targetId) return;

    upsertTerms({
      account_id: targetId,
      apr_bps: percentToBps(aprInput),
      credit_limit_cents: limitInput.trim() ? dollarsToCents(limitInput) : null,
      minimum_payment_cents: minPayInput.trim() ? dollarsToCents(minPayInput) : null,
      due_day_of_month: dueDay.trim() ? Math.min(31, Math.max(1, Number(dueDay))) : null,
      statement_close_day: null,
      loan_servicer: servicer.trim() || null,
      repayment_plan: repaymentPlan.trim() || null,
      is_subsidized: null,
      original_principal_cents: null,
      payoff_target_date: payoffDate || null,
    });

    setAprInput('');
    setLimitInput('');
    setMinPayInput('');
    setDueDay('');
    setServicer('');
    setRepaymentPlan('');
    setPayoffDate('');
  }

  return (
    <section className="mv-card" aria-labelledby="fin-debt-heading">
      <div className="mv-card-header">
        <div>
          <h2 id="fin-debt-heading">Credit cards &amp; loans</h2>
          <p className="mv-muted">Balances update from linked accounts. Enter APR, limits and payment terms manually.</p>
        </div>
      </div>

      <div className="mv-grid-3" style={{marginBottom:'1rem'}}>
        <div className="mv-stat">Personal debt<strong>{formatCents(debt.total)}</strong></div>
        <div className="mv-stat">Credit cards<strong>{formatCents(debt.cards)}</strong></div>
        <div className="mv-stat">Other debt<strong>{formatCents(debt.other)}</strong></div>
      </div>
      {liabilityAccounts.length === 0 ? (
        <p className="mv-muted">
          Add a credit card or student loan in <strong>Net Worth</strong> to attach APR and payoff terms.
        </p>
      ) : (
        <>
          <form onSubmit={handleSave} className="mv-form-grid" style={{ marginBottom: '1.25rem' }}>
            <select
              value={selectedId || liabilityAccounts[0]?.id || ''}
              onChange={(e) => setSelectedId(e.target.value)}
              aria-label="Liability account"
            >
              {liabilityAccounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} ({a.account_type})
                </option>
              ))}
            </select>
            <input
              type="text"
              inputMode="decimal"
              placeholder="APR % (e.g. 21.99)"
              value={aprInput}
              onChange={(e) => setAprInput(e.target.value)}
              aria-label="APR percent"
            />
            <input
              type="text"
              inputMode="decimal"
              placeholder="Credit limit (cards)"
              value={limitInput}
              onChange={(e) => setLimitInput(e.target.value)}
              aria-label="Credit limit"
            />
            <input
              type="text"
              inputMode="decimal"
              placeholder="Min payment"
              value={minPayInput}
              onChange={(e) => setMinPayInput(e.target.value)}
              aria-label="Minimum payment"
            />
            <input
              type="number"
              min={1}
              max={31}
              placeholder="Due day (1-31)"
              value={dueDay}
              onChange={(e) => setDueDay(e.target.value)}
              aria-label="Due day of month"
            />
            <input
              type="text"
              placeholder="Servicer (loans)"
              value={servicer}
              onChange={(e) => setServicer(e.target.value)}
              aria-label="Loan servicer"
            />
            <input
              type="text"
              placeholder="Repayment plan"
              value={repaymentPlan}
              onChange={(e) => setRepaymentPlan(e.target.value)}
              aria-label="Repayment plan"
            />
            <input
              type="date"
              value={payoffDate}
              onChange={(e) => setPayoffDate(e.target.value)}
              aria-label="Payoff target date"
            />
            <button type="submit" className="mv-btn-primary">
              Save Terms
            </button>
          </form>

          <div className="mv-table-wrap">
            <table className="mv-table">
              <thead>
                <tr>
                  <th>Account</th>
                  <th style={{ textAlign: 'right' }}>Balance</th>
                  <th style={{ textAlign: 'right' }}>APR</th>
                  <th style={{ textAlign: 'right' }}>Utilization / Limit</th>
                  <th style={{ textAlign: 'right' }}>Min Pay</th>
                  <th>Due Day</th>
                  <th>Servicer / Plan</th>
                </tr>
              </thead>
              <tbody>
                {liabilityAccounts.map((a) => {
                  const t = getTerms(a.id);
                  const balanceAbs = Math.max(0,-a.current_balance_cents);
                  const utilPct =
                    t?.credit_limit_cents && t.credit_limit_cents > 0
                      ? `${Math.round((balanceAbs / t.credit_limit_cents) * 100)}%`
                      : null;
                  return (
                    <tr key={a.id}>
                      <td>{a.name}</td>
                      <td style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
                        {formatCents(balanceAbs, a.currency)}
                      </td>
                      <td style={{ textAlign: 'right' }}>{formatBps(t?.apr_bps ?? null)}</td>
                      <td style={{ textAlign: 'right' }}>
                        {t?.credit_limit_cents
                          ? `${utilPct} of ${formatCents(t.credit_limit_cents)}`
                          : '—'}
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        {t?.minimum_payment_cents ? formatCents(t.minimum_payment_cents) : '—'}
                      </td>
                      <td>{t?.due_day_of_month ? `Day ${t.due_day_of_month}` : '—'}</td>
                      <td>{[t?.loan_servicer, t?.repayment_plan].filter(Boolean).join(' · ') || '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
};

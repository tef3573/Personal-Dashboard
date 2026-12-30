import React, { useEffect, useState } from 'react';
import { percentToBps } from './accountTermsTypes';
import { dollarsToCents, formatCents } from './types';

export interface FinIncomePlan {
  id: string;
  label: string;
  start_date: string;
  end_date: string;
  gross_pay_cents: number;
  estimated_tax_rate_bps: number;
  pay_frequency: 'weekly' | 'biweekly' | 'semimonthly' | 'monthly' | 'lump_sum';
}

const PLANS_KEY = 'mv_fin_income_plans_v1';

function loadPlans(): FinIncomePlan[] {
  try {
    const raw = localStorage.getItem(PLANS_KEY);
    if (raw) return JSON.parse(raw) as FinIncomePlan[];
  } catch {
    // ignore storage errors
  }
  return [];
}

export const IncomePlansTracker: React.FC = () => {
  const [plans, setPlans] = useState<FinIncomePlan[]>(() => loadPlans());
  const [label, setLabel] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [grossInput, setGrossInput] = useState('');
  const [taxInput, setTaxInput] = useState('20');
  const [frequency, setFrequency] = useState<FinIncomePlan['pay_frequency']>('biweekly');

  useEffect(() => {
    try {
      localStorage.setItem(PLANS_KEY, JSON.stringify(plans));
    } catch {
      // ignore storage errors
    }
  }, [plans]);

  function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const grossCents = dollarsToCents(grossInput);
    if (!label.trim() || !startDate || !endDate || grossCents <= 0) return;
    const taxBps = percentToBps(taxInput) ?? 0;
    const id =
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : String(Date.now());
    setPlans((prev) => [
      ...prev,
      {
        id,
        label: label.trim(),
        start_date: startDate,
        end_date: endDate,
        gross_pay_cents: grossCents,
        estimated_tax_rate_bps: taxBps,
        pay_frequency: frequency,
      },
    ]);
    setLabel('');
    setGrossInput('');
  }

  return (
    <section className="mv-card" aria-labelledby="fin-income-plans-heading">
      <div className="mv-card-header">
        <div>
          <h2 id="fin-income-plans-heading">Internship &amp; Income Planning</h2>
          <p className="mv-muted">Estimate after-tax paychecks and reserve buckets (#116)</p>
        </div>
      </div>

      <form onSubmit={handleAdd} className="mv-form-grid" style={{ marginBottom: '1rem' }}>
        <input
          type="text"
          placeholder="Plan label (e.g. Summer SWE Internship)"
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          required
        />
        <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} required />
        <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} required />
        <input
          type="text"
          inputMode="decimal"
          placeholder="Gross per paycheck ($)"
          value={grossInput}
          onChange={(e) => setGrossInput(e.target.value)}
          required
        />
        <input
          type="text"
          inputMode="decimal"
          placeholder="Est. tax %"
          value={taxInput}
          onChange={(e) => setTaxInput(e.target.value)}
        />
        <select
          value={frequency}
          onChange={(e) => setFrequency(e.target.value as FinIncomePlan['pay_frequency'])}
          aria-label="Pay frequency"
        >
          <option value="weekly">Weekly</option>
          <option value="biweekly">Biweekly</option>
          <option value="semimonthly">Semimonthly</option>
          <option value="monthly">Monthly</option>
          <option value="lump_sum">Lump sum</option>
        </select>
        <button type="submit" className="mv-btn-primary">
          + Add Plan
        </button>
      </form>

      <div className="mv-table-wrap">
        <table className="mv-table">
          <thead>
            <tr>
              <th>Plan</th>
              <th>Window</th>
              <th>Frequency</th>
              <th style={{ textAlign: 'right' }}>Gross</th>
              <th style={{ textAlign: 'right' }}>Est. Net</th>
            </tr>
          </thead>
          <tbody>
            {plans.length === 0 ? (
              <tr>
                <td colSpan={5} className="mv-muted" style={{ textAlign: 'center', padding: '1rem' }}>
                  No income plans yet.
                </td>
              </tr>
            ) : (
              plans.map((p) => {
                const netCents = Math.round(
                  p.gross_pay_cents * (1 - p.estimated_tax_rate_bps / 10000)
                );
                return (
                  <tr key={p.id}>
                    <td>{p.label}</td>
                    <td>
                      {p.start_date} → {p.end_date}
                    </td>
                    <td>{p.pay_frequency}</td>
                    <td style={{ textAlign: 'right' }}>{formatCents(p.gross_pay_cents)}</td>
                    <td style={{ textAlign: 'right' }}>{formatCents(netCents)}</td>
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

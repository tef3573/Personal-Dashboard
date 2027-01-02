import React, { useState } from 'react';
import { dollarsToCents, formatCents, type FinAccountType, type FinOwnership } from './types';
import { useNetWorth } from './useNetWorth';

export const NetWorthDashboard: React.FC = () => {
  const { accounts, manualAccounts, summary, history, addAccount, recordSnapshot } = useNetWorth();

  const [name, setName] = useState('');
  const [institution, setInstitution] = useState('');
  const [accountType, setAccountType] = useState<FinAccountType>('checking');
  const [ownership, setOwnership] = useState<FinOwnership>('personal');
  const [balanceInput, setBalanceInput] = useState('');

  const [snapAccountId, setSnapAccountId] = useState(accounts[0]?.id ?? '');
  const [snapBalanceInput, setSnapBalanceInput] = useState('');
  const [snapDate, setSnapDate] = useState(() => new Date().toISOString().slice(0, 10));

  function handleAddAccount(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    addAccount({
      name,
      institution,
      account_type: accountType,
      ownership,
      current_balance_cents: dollarsToCents(balanceInput),
    });
    setName('');
    setInstitution('');
    setBalanceInput('');
  }

  function handleRecordSnapshot(e: React.FormEvent) {
    e.preventDefault();
    const targetId = snapAccountId || accounts[0]?.id;
    if (!targetId) return;
    recordSnapshot(targetId, dollarsToCents(snapBalanceInput), snapDate);
    setSnapBalanceInput('');
  }

  return (
    <section className="mv-card" aria-labelledby="fin-networth-heading">
      <div className="mv-card-header">
        <div>
          <h2 id="fin-networth-heading">Net Worth Dashboard</h2>
          <p className="mv-muted">Assets, liabilities, snapshots, and custodial separation (#109)</p>
        </div>
      </div>

      <div className="mv-grid-3" style={{ marginBottom: '1rem' }}>
        <div className="mv-stat">
          <span className="mv-muted">Personal Net Worth</span>
          <strong>{formatCents(summary.personalNetWorthCents)}</strong>
        </div>
        <div className="mv-stat">
          <span className="mv-muted">Personal Assets</span>
          <strong>{formatCents(summary.personalAssetsCents)}</strong>
        </div>
        <div className="mv-stat">
          <span className="mv-muted">Personal Liabilities</span>
          <strong>{formatCents(summary.personalLiabilitiesCents)}</strong>
        </div>
      </div>

      <div className="mv-grid-2" style={{ marginBottom: '1.25rem' }}>
        <form onSubmit={handleAddAccount} className="mv-form-grid">
          <input
            type="text"
            placeholder="Account name (e.g. Chase Checking)"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
          <input
            type="text"
            placeholder="Institution (optional)"
            value={institution}
            onChange={(e) => setInstitution(e.target.value)}
          />
          <select value={accountType} onChange={(e) => setAccountType(e.target.value as FinAccountType)}>
            <option value="checking">Checking</option>
            <option value="savings">Savings</option>
            <option value="investment">Investment</option>
            <option value="retirement">Retirement</option>
            <option value="custodial">Custodial</option>
            <option value="credit_card">Credit Card</option>
            <option value="student_loan">Student Loan</option>
            <option value="auto_loan">Auto Loan</option>
            <option value="other_liability">Other Liability</option>
          </select>
          <select value={ownership} onChange={(e) => setOwnership(e.target.value as FinOwnership)}>
            <option value="personal">Personal</option>
            <option value="custodial">Custodial (separate)</option>
            <option value="joint">Joint</option>
          </select>
          <input
            type="text"
            inputMode="decimal"
            placeholder="Balance (e.g. 2500.00)"
            value={balanceInput}
            onChange={(e) => setBalanceInput(e.target.value)}
            required
          />
          <button type="submit" className="mv-btn-primary">
            + Add Account
          </button>
        </form>

        <form onSubmit={handleRecordSnapshot} className="mv-form-grid">
          <select
            value={snapAccountId || accounts[0]?.id || ''}
            onChange={(e) => setSnapAccountId(e.target.value)}
            aria-label="Snapshot account"
          >
            {manualAccounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name} ({a.ownership})
              </option>
            ))}
          </select>
          <input
            type="date"
            value={snapDate}
            onChange={(e) => setSnapDate(e.target.value)}
            required
          />
          <input
            type="text"
            inputMode="decimal"
            placeholder="Updated balance (e.g. 2650.00)"
            value={snapBalanceInput}
            onChange={(e) => setSnapBalanceInput(e.target.value)}
            required
          />
          <button type="submit">Log Snapshot</button>
        </form>
      </div>

      <div className="mv-table-wrap" style={{ marginBottom: '1rem' }}>
        <table className="mv-table">
          <thead>
            <tr>
              <th>Account</th>
              <th>Type</th>
              <th>Ownership</th>
              <th style={{ textAlign: 'right' }}>Balance</th>
            </tr>
          </thead>
          <tbody>
            {accounts.map((a) => (
              <tr key={a.id}>
                <td>{a.name}</td>
                <td>{a.account_type}</td>
                <td>{a.ownership}</td>
                <td style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
                  {formatCents(a.current_balance_cents, a.currency)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div>
        <h3>Snapshot History (Personal)</h3>
        {history.length === 0 ? (
          <p className="mv-muted">No snapshots recorded yet.</p>
        ) : (
          <ul>
            {history.map((pt) => (
              <li key={pt.date}>
                {pt.date}: <strong>{formatCents(pt.netWorthCents)}</strong>
              </li>
            ))}
          </ul>
        )}
        <p className="mv-muted">
          Custodial total (excluded from personal net worth): {formatCents(summary.custodialTotalCents)}
        </p>
      </div>
    </section>
  );
};

import { RocketReconciliation } from './RocketReconciliation';
import { cashFlow, localDay } from './insights';
import React, { useMemo, useState } from 'react';
import { dollarsToCents, formatCents, type FinTxnType } from './types';
import { useFinanceLedger } from './useFinanceLedger';

export const IncomeExpenseTracker: React.FC = () => {
  const { accounts, manualAccounts, corrections, categorize, overrides, error, categories, transactions, addTransaction, deleteTransaction } = useFinanceLedger();

  const today = localDay();
  const [monthFilter, setMonthFilter] = useState<string>(today.slice(0, 7));
  const [typeFilter, setTypeFilter] = useState<'all' | FinTxnType>('all');
  const [review, setReview] = useState(false);
  const [search, setSearch] = useState('');

  const [txnType, setTxnType] = useState<FinTxnType>('expense');
  const [txnDate, setTxnDate] = useState(today);
  const [amountInput, setAmountInput] = useState('');
  const [accountId, setAccountId] = useState(accounts[0]?.id ?? 'local-checking');
  const [categoryId, setCategoryId] = useState<string>('');
  const [merchant, setMerchant] = useState('');
  const [description, setDescription] = useState('');
  const [isPending, setIsPending] = useState(false);

  const filteredTxns = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions.filter((t) => {
      if (monthFilter && !t.txn_date.startsWith(monthFilter)) return false;
      if (typeFilter !== 'all' && t.txn_type !== typeFilter) return false;
      if (q) {
        const hay = `${t.merchant ?? ''} ${t.description ?? ''} ${t.notes ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [transactions, monthFilter, typeFilter, search]);

  const summary = cashFlow(filteredTxns);
  const uncertain = filteredTxns.filter(t=>t.review_reason);
  const visible = review ? uncertain : filteredTxns;

  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c.name])), [categories]);
  const accountMap = useMemo(() => new Map(accounts.map((a) => [a.id, a.name])), [accounts]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cents = dollarsToCents(amountInput);
    if (cents <= 0) return;
    await addTransaction({
      account_id: accountId || accounts[0]?.id || 'local-checking',
      category_id: categoryId || null,
      txn_date: txnDate,
      amount_cents: cents,
      txn_type: txnType,
      merchant,
      description,
      is_pending: isPending,
    });
    setAmountInput('');
    setMerchant('');
    setDescription('');
    setIsPending(false);
  }

  return (
    <section className="mv-card" aria-labelledby="fin-ledger-heading">
      <div className="mv-card-header">
        <div>
          <h2 id="fin-ledger-heading">Income &amp; Expense Ledger</h2>
          <p className="mv-muted">Net cash flow includes contributions. Pending entries, card payments and internal transfers are excluded. Adjust Plaid categories here. Corrections sync across devices.</p>
        </div>
        <div className="mv-row">
          <input
            type="month"
            value={monthFilter}
            onChange={(e) => setMonthFilter(e.target.value)}
            aria-label="Filter by month"
          />
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as 'all' | FinTxnType)}
            aria-label="Filter by type"
          >
            <option value="all">All types</option>
            <option value="income">Income</option>
            <option value="expense">Expense</option>
            <option value="transfer">Transfer</option>
          </select>
          <input
            type="search"
            placeholder="Search merchant or note…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search transactions"
          />
        </div>
      </div>

      <RocketReconciliation />
      {error && <p role="alert">{error}</p>}
      <div className="mv-grid-3" style={{ marginBottom: '1rem' }}>
        <div className="mv-stat">
          <span className="mv-muted">Inflows</span>
          <strong>{formatCents(summary.incomeCents)}</strong>
        </div>
        <div className="mv-stat">
          <span className="mv-muted">Expenses</span>
          <strong>{formatCents(summary.expenseCents)}</strong>
        </div>
        <div className="mv-stat">
          <span className="mv-muted">Invested</span>
          <strong>{formatCents(summary.investedCents)}</strong>
        </div>
        <div className="mv-stat">
          <span className="mv-muted">Net Cash Flow</span>
          <strong>{formatCents(summary.netCents)}</strong>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="mv-form-grid" style={{ marginBottom: '1.25rem' }}>
        <select value={txnType} onChange={(e) => {setTxnType(e.target.value as FinTxnType);setCategoryId('');}} aria-label="Transaction type">
          <option value="expense">Expense (-)</option>
          <option value="income">Income (+)</option>
          <option value="transfer">Transfer</option>
        </select>
        <input type="date" value={txnDate} onChange={(e) => setTxnDate(e.target.value)} required aria-label="Date" />
        <input
          type="text"
          inputMode="decimal"
          placeholder="Amount (e.g. 42.50)"
          value={amountInput}
          onChange={(e) => setAmountInput(e.target.value)}
          required
          aria-label="Amount in dollars"
        />
        <input
          type="text"
          placeholder="Merchant (e.g. Trader Joe's)"
          value={merchant}
          onChange={(e) => setMerchant(e.target.value)}
          aria-label="Merchant"
        />
        <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} aria-label="Category">
          <option value="">Uncategorized</option>
          {categories.filter(c=>c.kind===txnType || (txnType==='expense' && c.id==='investment')).filter(c=>txnType!=='transfer' || c.id!=='investment').map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} ({c.kind})
            </option>
          ))}
        </select>
        <select value={accountId} onChange={(e) => setAccountId(e.target.value)} aria-label="Account">
          {manualAccounts.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
        <input
          type="text"
          placeholder="Description / note"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          aria-label="Description"
        />
        <label className="mv-checkbox">
          <input type="checkbox" checked={isPending} onChange={(e) => setIsPending(e.target.checked)} />
          Pending
        </label>
        <button type="submit" className="mv-btn-primary">
          + Add Entry
        </button>
      </form>

      <div className="mv-row" style={{marginBottom:12}}>
        <button type="button" aria-pressed={!review} onClick={()=>setReview(false)}>All entries ({filteredTxns.length})</button>
        <button type="button" aria-pressed={review} onClick={()=>setReview(true)}>Needs review ({uncertain.length})</button>
        {review && <span className="mv-muted">Choose a category to confirm it. Totals above keep the full selection.</span>}
      </div>
      <div className="mv-table-wrap">
        <table className="mv-table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Merchant</th>
              <th>Category</th>
              <th>Account</th>
              <th>Type</th>
              <th style={{ textAlign: 'right' }}>Amount</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {visible.length === 0 ? (
              <tr>
                <td colSpan={7} className="mv-muted" style={{ textAlign: 'center', padding: '1rem' }}>
                  No transactions for this filter yet.
                </td>
              </tr>
            ) : (
              visible.map((t) => (
                <tr key={t.id}>
                  <td>{t.txn_date}</td>
                  <td>
                    {t.merchant || t.description || '—'}
                    {t.review_reason && <span className="mv-badge">{t.review_reason}</span>}
                    {t.is_pending ? <span className="mv-badge">Pending</span> : null}
                  </td>
                  <td>{t.external_id ? (
                    <select aria-label={'Category for ' + (t.merchant || t.txn_date)}
                      disabled={!corrections.ready || corrections.saving} value={overrides[t.id] || ''} onChange={e=>categorize(t.id,e.target.value)}>
                      <option value="">{overrides[t.id] ? 'Reset to automatic' : (t.rocket_category ? 'Rocket Money · ' : 'Auto · ') + (categoryMap.get(t.category_id || '') || 'Uncategorized')}</option>
                      {categories.filter(c=>(c.kind==='transfer' && (c.id!=='investment' || t.amount_cents<0)) || (t.amount_cents < 0 ? c.kind==='expense' : c.kind==='income'))
                        .map(c=><option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                  ) : t.category_id ? categoryMap.get(t.category_id) ?? '—' : '—'}</td>
                  <td>{accountMap.get(t.account_id) ?? '—'}</td>
                  <td>{t.txn_type}</td>
                  <td style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
                    {formatCents(t.amount_cents)}
                  </td>
                  <td style={{ textAlign: 'right' }}>
                     {t.external_id ? 'Plaid' : <button type="button" onClick={() => deleteTransaction(t.id)} aria-label="Delete transaction">
                      ×
                    </button>}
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

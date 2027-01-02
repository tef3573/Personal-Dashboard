import { useState, type ReactNode } from 'react';
import { cashFlow, debtTotals, localDay, monthsThrough, recurring } from './insights';
import { formatCents } from './types';
import { LedgerContext, useFinanceLedger, useLedgerState } from './useFinanceLedger';
import { useNetWorth } from './useNetWorth';

export function LedgerProvider({children,user=""}:{children: ReactNode; user?:string}) {
  const ledger = useLedgerState(user);
  return <LedgerContext.Provider value={ledger}>
    {ledger.corrections.warning && <p role="alert">{ledger.corrections.warning}</p>}
    {Object.keys(ledger.corrections.localOnly).length>0 && ledger.corrections.ready && (
      <div className="mv-row" role="status">
        <span>{Object.keys(ledger.corrections.localOnly).length} corrections on this device only</span>
        <button type="button" disabled={ledger.corrections.saving}
          onClick={()=>void ledger.corrections.save(ledger.corrections.localOnly)}>Sync existing corrections</button>
      </div>
    )}
    {(ledger.corrections.saving || ledger.corrections.notice) &&
      <p role="status">{ledger.corrections.saving ? 'Saving corrections…' : ledger.corrections.notice}</p>}
    {children}</LedgerContext.Provider>;
}

function amountRow(label:string, amount:number, max:number) {
  return <div key={label} className="fin-line">
    <span>{label}</span>
    <span className="fin-track" aria-hidden="true">
      <span style={{width: (max ? amount/max*100 : 0)+'%'}} />
    </span>
    <strong>{formatCents(amount)}</strong>
  </div>;
}

export function FinanceOverview() {
  const {transactions,accounts,categories} = useFinanceLedger();
  const {summary} = useNetWorth();
  const today = localDay();
  const [month,setMonth] = useState(today.slice(0,7));
  const series = monthsThrough(month).map(ym=>{
    const rows = transactions.filter(t=>t.txn_date.startsWith(ym));
    return {ym,hasData:rows.some(t=>!t.is_pending),...cashFlow(rows)};
  });
  const current = series[5];
  const peak = Math.max(...series.map(s=>s.expenseCents));
  const charges = recurring(transactions,today);
  const debt = debtTotals(accounts);
  const breakdown = [...current.spending].sort((a,b)=>b[1]-a[1]);
  const metrics = [
    ['Inflows',current.incomeCents],['Spending',current.expenseCents],['Invested',current.investedCents],['Net cash flow',current.netCents],
  ] as const;
  return <>
    <section className="mv-card fin-overview">
      <div className="mv-card-header">
        <div>
          <h2>Monthly cash flow</h2>
          <p className="mv-muted">Net cash flow subtracts spending and investments from posted inflows. Card payments and internal transfers are excluded.</p>
        </div>
        <input type="month" aria-label="Cash flow month" value={month}
          onChange={e=>setMonth(e.target.value || today.slice(0,7))} />
      </div>
      <div className="mv-grid-3">
        {metrics.map(([title,value])=><div key={title} className="mv-stat">
          <span>{title}</span><strong>{current.hasData ? formatCents(value) : '—'}</strong>
        </div>)}
      </div>
      <div className="fin-columns">
        <div>
          <h3>Spending by category</h3>
          {breakdown.map(([id,amount])=>amountRow(categories.find(c=>c.id===id)?.name || 'Other spending',amount,current.expenseCents))}
          {!breakdown.length && <p>No posted expenses for this month.</p>}
          <p className="mv-muted">Labels use Rocket Money matches and merchant estimates. Review uncertain entries in Ledger.</p>
        </div>
        <div>
          <h3>Six months of spending</h3>
          {series.map(s=>{
            const label = new Date(s.ym+'-01T12:00:00').toLocaleDateString('en-US',{month:'short',year:'numeric'});
            return s.hasData ? amountRow(label,s.expenseCents,peak) :
              <div className="fin-line" key={s.ym}><span>{label}</span><span/><span>No entries</span></div>;
          })}
          <p className="mv-muted">Months reflect available history and may be incomplete.</p>
        </div>
      </div>
    </section>
    <section className="mv-card">
      <div className="mv-card-header"><h2>Current balances</h2></div>
      <div className="mv-grid-3">
        <div className="mv-stat">Personal net worth<strong>{formatCents(summary.personalNetWorthCents)}</strong></div>
        <div className="mv-stat">Personal assets<strong>{formatCents(summary.personalAssetsCents)}</strong></div>
        <div className="mv-stat">Outstanding debt<strong>{formatCents(debt.total)}</strong></div>
      </div>
      <p className="mv-muted">Includes joint balances. Custodial balances are separate in Net Worth.</p>
    </section>
    <section className="mv-card">
      <div className="mv-card-header">
        <div><h2>Likely bills &amp; subscriptions</h2>
          <p className="mv-muted">Estimates from three similar charges at regular intervals on the same account. Dates are predictions only.</p>
        </div>
      </div>
      {!charges.length ? <p>No recent recurring patterns yet.</p> :
      <div className="mv-table-wrap"><table className="mv-table">
        <thead><tr><th>Merchant</th><th>Account</th><th>Frequency</th><th>Last charge</th><th>Expected around</th></tr></thead>
        <tbody>{charges.map(({last,period,next})=><tr key={last.id}>
          <td>{last.merchant || last.description}</td><td>{accounts.find(a=>a.id===last.account_id)?.name}</td>
          <td>{period===30?'Monthly':period===14?'Every two weeks':'Weekly'}</td>
          <td>{formatCents(-last.amount_cents)}</td>
          <td>{new Date(next+'T12:00:00').toLocaleDateString('en-US')}</td>
        </tr>)}</tbody>
      </table></div>}
    </section>
  </>;
}

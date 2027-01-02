import { useState } from 'react';
import { cashFlow } from './insights';
import { useFinanceLedger } from './useFinanceLedger';
import { RocketReconciliation } from './RocketReconciliation';
import { formatCents } from './types';

const views = ['Needs review','Corrected','All linked entries'] as const;

export function ReconciliationCenter() {
  const {transactions,accounts,categories,overrides,corrections,categorize}=useFinanceLedger();
  const [selection,setSelection]=useState<string[]>([]);
  const [month,setMonth]=useState('');
  const [account,setAccount]=useState('');
  const [search,setSearch]=useState('');
  const [view,setView]=useState<typeof views[number]>('Needs review');
  const linked=transactions.filter(t=>t.external_id);
  const accountIds=new Set(linked.map(t=>t.account_id));
  const names=new Map(accounts.map(a=>[a.id,[a.institution,a.name].filter(Boolean).join(' · ')]));
  const labels=new Map(categories.map(c=>[c.id,c.name]));
  const query=search.trim().toLowerCase();
  const selected=linked.filter(t=>
    (!selection.length || selection.includes(t.id)) &&
    (!month || t.txn_date.startsWith(month)) && (!account || t.account_id===account) &&
    [t.merchant,t.description,labels.get(t.category_id || '')].join(' ').toLowerCase().includes(query)
  );
  const groups={
    'Needs review':selected.filter(t=>t.review_reason),
    'Corrected':selected.filter(t=>overrides[t.id]),
    'All linked entries':selected,
  };
  const shown=groups[view];
  const totals=cashFlow(selected);
  const disabled=!corrections.ready || corrections.saving;

  return <section className="mv-card fin-center" aria-labelledby="reconcile-title">
    <div className="mv-card-header">
      <div>
        <h2 id="reconcile-title">Financial Reconciliation Center</h2>
        <p className="mv-muted">Review linked transactions. Changes update your reports across devices without changing bank records.</p>
      </div>
      <button type="button" disabled={corrections.saving} onClick={()=>void corrections.reload()}>Refresh corrections</button>
    </div>
    <RocketReconciliation onInspect={ids=>{
      setSelection(ids);
      setSearch('');
      setMonth('');
      setAccount('');
      setView('All linked entries');
    }}/>
    {selection.length>0 && <p role="status">Showing the selected Plaid entries from the CSV comparison. <button type="button" onClick={()=>setSelection([])}>Show all</button></p>}
    <div className="mv-row fin-filters">
      <label>Month<input type="month" value={month} onChange={e=>setMonth(e.target.value)} /></label>
      <label>Account<select value={account} onChange={e=>setAccount(e.target.value)}>
        <option value="">All linked accounts</option>
        {accounts.filter(a=>accountIds.has(a.id)).map(a=><option key={a.id} value={a.id}>{names.get(a.id)}</option>)}
      </select></label>
      <label>Search<input type="search" placeholder="Merchant or category" value={search} onChange={e=>setSearch(e.target.value)} /></label>
      <button type="button" onClick={()=>{setMonth('');setSearch('');setAccount('');setSelection([]);}}>Clear filters</button>
    </div>
    <div className="mv-grid-3">
      <div className="mv-stat">Everyday spending<strong>{formatCents(totals.expenseCents)}</strong></div>
      <div className="mv-stat">Invested<strong>{formatCents(totals.investedCents)}</strong></div>
      <div className="mv-stat">Net cash flow<strong>{formatCents(totals.netCents)}</strong></div>
    </div>
    <p className="mv-muted">Totals cover all filtered posted entries. Transfers and card payments are excluded. Investment contributions reduce net cash flow.</p>
    <div className="mv-row fin-views" aria-label="Review status">
      {views.map(v=><button type="button" key={v} aria-pressed={view===v} onClick={()=>setView(v)}>{v} ({groups[v].length})</button>)}
    </div>
    {shown.length===0 && <p>{!corrections.ready ? 'Waiting for saved corrections…' :
      view==='Needs review' ? 'No uncertain entries for these filters. Use All linked entries to check other categories.' : 'No matching entries.'}</p>}
    {shown.map(t=>{
      const current=t.category_id || '';
      const name=t.merchant || t.description || 'Unnamed transaction';
      const saved=corrections.records[t.id];
      const reason=corrections.localOnly[t.id] ? 'On this device' : saved?.category ? 'Corrected' :
        t.review_reason || (t.rocket_category ? 'Rocket Money' : 'Automatic');
      return <article key={t.id} className="fin-review-row">
        <div>
          <strong>{name}</strong>
          <div className="mv-muted">{t.txn_date} · {names.get(t.account_id)}</div>
          <small>{reason}{t.is_pending ? ' · Pending' : ''}</small>
          {t.rocket_category && <small> · CSV label {labels.get(t.rocket_category)}</small>}
        </div>
        <strong>{formatCents(t.amount_cents)}</strong>
        <select value={current} disabled={disabled} aria-label={'Category for '+name+' on '+t.txn_date}
          onChange={e=>void categorize(t.id,e.target.value)}>
          {!labels.has(current) && <option value={current} disabled>Choose category</option>}
          {categories.filter(c=>c.kind==='transfer' ? c.id!=='investment' || t.amount_cents<0 :
            c.kind===(t.amount_cents<0?'expense':'income')).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        {overrides[t.id] ?
          <button type="button" disabled={disabled} onClick={()=>void categorize(t.id,'')}>Reset</button> :
          <button type="button" disabled={disabled || !labels.has(current)} onClick={()=>void categorize(t.id,current)}>Confirm</button>}
      </article>;
    })}
  </section>;
}

import { useContext, useMemo, useState } from 'react';
import { PlaidData } from './plaidData';
import { useFinanceLedger } from './useFinanceLedger';
import { parseExport, reconcile, type ExportRows } from './rocketMoney';
import { formatCents } from './types';

export function RocketReconciliation({onInspect}:{onInspect?:(ids:string[])=>void}={}) {
  const bank = useContext(PlaidData);
  const {categories, overrides, corrections, applySuggestions} = useFinanceLedger();
  const [rows,setRows] = useState<ExportRows>([]);
  const [message,setMessage] = useState('');
  const matches = useMemo(()=>reconcile(rows,bank.transactions,
    new Set(bank.accounts.filter(a=>a.is_liability).map(a=>a.id))),[rows,bank]);
  const bankRows = new Map(bank.transactions.map(t=>[t.id,t]));
  const suggestions:Record<string,string> = {};
  const preview = matches.map(match=>{
    const {id,category} = match;
    const existing = id && bankRows.get(id);
    let result = match.reason;
    if (id && category && existing) {
      if (overrides[id] || existing.category_id || existing.rocket_category) result='Existing label kept';
      else {
        suggestions[id]=category;
        result='Apply · '+categories.find(c=>c.id===category)?.name;
      }
    }
    return {...match,result};
  });
  const candidates=new Set(matches.flatMap(m=>m.candidateIds));
  const dates=rows.map(r=>r.date).sort();
  const unmatched=bank.transactions.filter(t=>t.txn_date>=dates[0] && t.txn_date<=dates[dates.length-1] && !candidates.has(t.id));
  const count = Object.keys(suggestions).length;
  return <details className="fin-reconcile">
    <summary>Compare a Rocket Money CSV</summary>
    <p>Compare all dates with linked accounts in this browser. Applying saves only matched category labels to your account. The file stays here and no transactions are added.</p>
    <input aria-label="Rocket Money transactions CSV" type="file" accept=".csv,text/csv" onChange={async e=>{
      const file=e.target.files?.[0];
      if (!file) return;
      e.target.value='';
      setRows([]);
      onInspect?.([]);
      setMessage('');
      try {
        if (file.size>5000000) throw new Error('Choose a CSV under 5 MB.');
        setRows(parseExport(await file.text()));
      } catch (err) { setMessage(err instanceof Error ? err.message : 'Unable to read CSV.'); }
    }}/>
    <p role="status">{message}</p>
    {rows.length>0 && <>
      <p>{rows.length} rows · {count} new labels · {matches.filter(m=>m.reason).length} set aside · {preview.filter(m=>m.result==='Existing label kept').length} already labeled</p>
      {onInspect && <p>
        <button type="button" disabled={!unmatched.length} onClick={()=>onInspect(unmatched.map(t=>t.id))}>
          Review {unmatched.length} Plaid entries without a CSV match
        </button> · {dates[0]} to {dates[dates.length-1]}
      </p>}
      <div className="mv-table-wrap" style={{maxHeight:300}}>
        <table className="mv-table">
          <thead><tr><th>Date</th><th>Merchant</th><th>Ledger amount</th><th>Rocket Money</th><th>Result</th></tr></thead>
          <tbody>{preview.map(({row,result,candidateIds},i)=><tr key={i}><td>{row.date}</td><td>{row.name}</td>
            <td>{formatCents(row.cents)}</td><td>{row.category}</td><td>{result} {onInspect && candidateIds.length>0 &&
              <button type="button" onClick={()=>onInspect(candidateIds)}>Inspect</button>}</td></tr>)}</tbody>
        </table>
      </div>
      <div className="mv-row">
        <button type="button" disabled={!count || !corrections.ready || corrections.saving} onClick={async ()=>{
          if (!await applySuggestions(suggestions)) return;
          setMessage('Applied '+count+' labels. Reset individual labels in the ledger.');
        }}>Apply {count} labels</button>
        <button type="button" onClick={()=>{setRows([]);setMessage('');onInspect?.([]);}}>Clear preview</button>
      </div>
    </>}
  </details>;
}

import type { FinTransaction } from './types';

const mapping = new Map(Object.entries({
  'credit card payment':'card-payment', 'internal transfers':'cat-8', 'savings transfer':'savings-transfer',
  'investment':'investment', 'investments':'investment', 'income':'inflow', 'dining & drinks':'cat-4',
  'entertainment & rec.':'entertainment', 'auto & transport':'cat-6', 'software & tech':'software',
  'fees':'fees', 'groceries':'cat-3', 'personal care':'personal', 'health & wellness':'cat-7',
  'education':'education', 'shopping':'shopping', 'bills & utilities':'bills', 'home':'cat-5',
}));

// Parse only the columns needed to compare an export. Never persist the file.
export function parseExport(text:string) {
  const rows:string[][] = [];
  let row:string[] = [], field='', quoted=false;
  const input = text.replace(/^\uFEFF/,'')+'\n';
  for (let i=0;i<input.length;i++) {
    const c=input[i];
    if (c==='"') {
      if (quoted && input[i+1]==='"') { field+='"'; i++; }
      else quoted=!quoted;
    } else if (!quoted && (c===',' || c==='\n')) {
      row.push(field.trim());
      field='';
      if (c==='\n') {
        if (row.some(Boolean)) rows.push(row);
        row=[];
      }
    } else field+=c;
  }
  const headers=rows.shift() ?? [];
  const columns=['Date','Amount','Name','Description','Account Type','Category'];
  if (quoted || !rows.length || columns.some(c=>!headers.includes(c)))
    throw new Error('Choose an original Rocket Money transactions CSV with dates, amounts and categories.');
  return rows.map((cells,index)=>{
    const [date,amount,name,description,type,category]=columns.map(c=>cells[headers.indexOf(c)]);
    const cents=-Math.round(Number(amount)*100);
    if (cells.length!==headers.length || !/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(date)
      || !Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0,10)!==date
      || !/^-?\d+(\.\d{1,2})?$/.test(amount) || !Number.isSafeInteger(cents))
      throw new Error('Check the date and dollar amount on CSV row '+(index+2)+'.');
    return {date,cents,name,description,type,category};
  });
}

function normalize(s:string|null) {
  return (s || '').toLowerCase().replace(/[^a-z0-9]/g,'');
}

export type ExportRows = ReturnType<typeof parseExport>;
export function reconcile(rows:ExportRows, ledger:FinTransaction[], cards:Set<string>) {
  const groups=new Map<string,FinTransaction[]>();
  for (const t of ledger) {
    if (!t.external_id) continue;
    const key=t.txn_date+'|'+t.amount_cents;
    const bucket=groups.get(key) || [];
    bucket.push(t);
    groups.set(key,bucket);
  }
  const counts=new Map<string,number>();
  const matches=rows.map(row=>{
    const names=[row.name,row.description].map(normalize).filter(Boolean);
    const candidates=(groups.get(row.date+'|'+row.cents) || []).filter(t=>
      (row.type==='Credit Card' ? cards.has(t.account_id) : row.type==='Cash' && !cards.has(t.account_id))
      && [t.merchant,t.description].some(s=>names.includes(normalize(s))));
    for (const t of candidates) counts.set(t.id,(counts.get(t.id)||0)+1);
    return candidates;
  });
  return rows.map((row,index)=>{
    const candidates=matches[index];
    const t=candidates[0];
    const category=mapping.get(row.category.toLowerCase());
    const reason = !t ? 'No exact match' :
      candidates.length!==1 || counts.get(t.id)!==1 ? 'Ambiguous' :
      t.is_pending ? 'Pending' : !category ? 'Unmapped category' :
      (row.cents>0 && !['inflow','cat-8','card-payment','savings-transfer'].includes(category))
        || (row.cents<=0 && category==='inflow') ? 'Check direction' :
      category==='card-payment' && /\b(zelle|venmo|cash app)\b/i.test(row.name+' '+row.description)
        ? 'Check payment type' : '';
    return {row,category,reason,candidateIds:candidates.map(candidate=>candidate.id),id:reason ? undefined : t.id};
  });
}

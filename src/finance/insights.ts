import type { FinAccount, FinCategory, FinTransaction } from './types';

export function localDay(date = new Date()) {
  return [date.getFullYear(), String(date.getMonth()+1).padStart(2,'0'), String(date.getDate()).padStart(2,'0')].join('-');
}

const expenseCategories: FinCategory[] = [
  ['bills','Utilities & subscriptions'], ['shopping','Shopping'], ['other','Other spending'],
].map(([id,name],i) => ({id, name, kind:'expense', color:null, sort_order:10+i}));

export const extraCategories: FinCategory[] = [
  ...expenseCategories,
  {id:'inflow',name:'Other inflows',kind:'income',color:null,sort_order:13},
];

// Older imports have no bank category. Only suggest categories on the display copy.
function guess(t: FinTransaction, liability: boolean) {
  const label = [t.merchant,t.description].join(' ');
  if (/\b(transfer|xfer|credit card (payment|pmt)|cardmember (payment|pmt)|payment thank you|payment received|cc pymt)\b/i.test(label)
      || (liability && t.amount_cents > 0 && /\b(payment|autopay|pymt)\b/i.test(label))) return 'cat-8';
  if (t.amount_cents >= 0) return /\b(payroll|salary|direct dep(osit)?)\b/i.test(label) ? 'cat-1' : 'inflow';
  if (/\b(grocery|groceries|aldi|kroger|publix|whole foods|trader joe|safeway|food lion|wegmans)\b/i.test(label)) return 'cat-3';
  if (/\b(restaurant|cafe|coffee|starbucks|doordash|uber eats|grubhub|pizza|dunkin|chipotle|mcdonald)\b/i.test(label)) return 'cat-4';
  if (/\b(rent|mortgage|apartment|apartments)\b/i.test(label)) return 'cat-5';
  if (/\b(uber|lyft|transit|metro|parking|exxon|shell|chevron)\b/i.test(label)) return 'cat-6';
  if (/\b(pharmacy|medical|dental|cvs|walgreens|fitness|gym|hospital)\b/i.test(label)) return 'cat-7';
  if (/\b(netflix|spotify|hulu|subscription|electric|utility|utilities|verizon|comcast|insurance|disney|xfinity|internet|rocket money)\b/i.test(label)) return 'bills';
  if (/\b(amazon|amzn|target|walmart|costco|etsy)\b/i.test(label)) return 'shopping';
  return 'other';
}

export function classify(t: FinTransaction, liability: boolean, categories: FinCategory[], override?: string): FinTransaction {
  const category_id = override || t.category_id || (t.txn_type === 'transfer' ? 'cat-8' : guess(t,liability));
  const transfer = category_id === 'cat-8' || categories.some(c => c.id === category_id && c.kind === 'transfer');
  return {...t,category_id,txn_type:transfer ? 'transfer' : t.amount_cents < 0 ? 'expense' : 'income'};
}

export function cashFlow(rows: FinTransaction[]) {
  let incomeCents = 0, expenseCents = 0;
  const spending = new Map<string,number>();
  for (const t of rows) {
    if (t.is_pending || t.txn_type === 'transfer') continue;
    if (t.amount_cents > 0) incomeCents += t.amount_cents;
    if (t.amount_cents < 0) {
      expenseCents -= t.amount_cents;
      const id = t.category_id || 'other';
      spending.set(id,(spending.get(id) || 0) - t.amount_cents);
    }
  }
  return {incomeCents,expenseCents,netCents:incomeCents-expenseCents,spending};
}

export function monthsThrough(month:string) {
  const [year,m] = month.split('-').map(Number);
  return Array.from({length:6},(_,i)=>localDay(new Date(year,m-6+i,1)).slice(0,7));
}

export function recurring(rows:FinTransaction[], today:string) {
  const groups = new Map<string,FinTransaction[]>();
  for (const t of rows) {
    const name = (t.merchant || t.description || '').trim().toLowerCase();
    if (!name || t.is_pending || t.txn_type !== 'expense' || t.amount_cents >= 0 || t.txn_date > today) continue;
    const key = t.account_id + '|' + name;
    const group = groups.get(key) || [];
    group.push(t);
    groups.set(key,group);
  }
  const results = [];
  const days = (a:string,b:string) => (Date.parse(b)-Date.parse(a))/86400000;
  for (const group of groups.values()) {
    group.sort((a,b)=>b.txn_date.localeCompare(a.txn_date));
    const [last,prev,older] = group;
    if (!older) continue;
    const intervals = [days(prev.txn_date,last.txn_date),days(older.txn_date,prev.txn_date)];
    const period = [7,14,30].find(n => intervals.every(d=>Math.abs(d-n)<=(n===30?4:1)));
    if (!period || days(last.txn_date,today)>period+6) continue;
    if ([prev,older].some(t=>Math.abs(t.amount_cents-last.amount_cents)>Math.abs(last.amount_cents)*0.2)) continue;
    const next = new Date(last.txn_date);
    if (period===30) {
      const day = next.getUTCDate();
      next.setUTCMonth(next.getUTCMonth()+2,0);
      next.setUTCDate(Math.min(day,next.getUTCDate()));
    } else next.setUTCDate(next.getUTCDate()+period);
    results.push({last,period,next:next.toISOString().slice(0,10)});
  }
  return results.sort((a,b)=>a.next.localeCompare(b.next));
}

export function debtTotals(accounts:FinAccount[]) {
  const active = accounts.filter(a=>a.is_active && a.is_liability && a.ownership !== 'custodial');
  const cards = active.filter(a=>a.account_type==='credit_card');
  const owed = (items:FinAccount[])=>items.reduce((n,a)=>n+Math.max(0,-a.current_balance_cents),0);
  return {total:owed(active),cards:owed(cards),other:owed(active)-owed(cards)};
}

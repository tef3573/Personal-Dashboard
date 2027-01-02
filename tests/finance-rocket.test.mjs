import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseExport, reconcile } from '../src/finance/rocketMoney.ts';
import { cashFlow, classify, extraCategories, merchantHints } from '../src/finance/insights.ts';

const header='Date,Account Type,Name,Amount,Description,Category';
const file=header+'\r\n2026-12-01,Cash,"Corner, Store",12.34,"Line one\n""line two""",Groceries';
const charge={id:'a',external_id:'ext',account_id:'checking',txn_date:'2026-12-01',
  amount_cents:-1234,merchant:'Corner Store',txn_type:'expense'};
const classifyRow=(t,override)=>classify(t,false,extraCategories,override);

test('CSV handles quoted merchants, embedded lines, sign reversal and mismatches',()=>{
  const rows=parseExport('\uFEFF'+file);
  assert.equal(rows[0].cents,-1234);
  assert.equal(rows[0].description,'Line one\n"line two"');
  const compare=tx=>reconcile(rows,tx,new Set())[0];
  assert.equal(compare([charge]).id,'a');
  assert.equal(compare([charge]).category,'cat-3');
  for (const patch of [{external_id:null},{merchant:'Other'},{amount_cents:1234},{is_pending:true},{txn_date:'2026-12-02'}])
    assert.equal(compare([{...charge,...patch}]).id,undefined);
  assert.equal(reconcile(rows,[charge],new Set(['checking']))[0].id,undefined);
  assert.throws(()=>parseExport(file.replace('12.34','bad')));
  assert.throws(()=>parseExport('not a CSV'));
});
test('duplicate candidates in either source and peer payments require review',()=>{
  const rows=parseExport(file);
  assert.equal(reconcile(rows,[charge,{...charge,id:'b'}],new Set())[0].reason,'Ambiguous');
  assert.ok(reconcile([...rows,...rows],[charge],new Set()).every(r=>!r.id));
  const peer={...rows[0],name:'Zelle credit',category:'Credit Card Payment',cents:1000};
  assert.equal(reconcile([peer],[{...charge,merchant:peer.name,amount_cents:1000}],new Set())[0].reason,'Check payment type');
});
test('repeated labels do not duplicate entries and manual choices win',()=>{
  const tx={...charge,rocket_category:'cat-3'};
  assert.equal(classifyRow(tx).category_id,'cat-3');
  assert.equal(classifyRow(tx,'shopping').category_id,'shopping');
  assert.equal(classifyRow(tx,'cat-8').txn_type,'transfer');
  const history=[tx,{...tx,id:'b'}];
  assert.equal(merchantHints(history)(charge),'cat-3');
  assert.equal(merchantHints([...history,{...tx,rocket_category:'shopping'}])(charge),undefined);
  assert.equal(merchantHints(history)({...charge,account_id:'other'}),undefined);
});
test('cash flow separates investing, savings, card payments and everyday spending',()=>{
  const rows=['To Brokerage','From Personal Savings','To Child Checking','Credit card payment','Kroger']
    .map(merchant=>classifyRow({...charge,merchant}));
  const totals=cashFlow(rows);
  assert.equal(totals.expenseCents,1234);
  assert.equal(totals.investedCents,1234);
  assert.equal(totals.netCents,-2468);
  assert.equal(totals.spending.size,1);
  assert.equal(classifyRow({...charge,merchant:'Zelle credit',amount_cents:100}).review_reason,'Check payment type');
  assert.equal(classifyRow({...charge,merchant:'Zelle credit',amount_cents:100},'inflow').review_reason,undefined);
});

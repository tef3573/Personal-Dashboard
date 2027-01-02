import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cashFlow, classify, debtTotals, monthsThrough, recurring } from '../src/finance/insights.ts';

const charge = { merchant:'Netflix',txn_date:'2027-01-31',account_id:'one',txn_type:'expense',amount_cents:-999 };
test('monthly posted totals exclude transfers and pending entries',()=>{
  const rows = [classify(charge,false,[]),{...charge,is_pending:true},
    classify({...charge,merchant:'Card payment'},false,[],'cat-8'),
    classify({...charge,merchant:'Payment received',amount_cents:900},true,[]),
    classify({...charge,merchant:'Payroll',amount_cents:3000},false,[])];
  const totals = cashFlow(rows);
  assert.equal(totals.netCents,2001);
  assert.equal(totals.spending.get('bills'),999);
  assert.equal(totals.expenseCents,999);
  assert.equal(totals.incomeCents,3000);
});
test('category corrections take precedence and preserve source',()=>{
  assert.equal(classify(charge,false,[],'cat-3').category_id,'cat-3');
  assert.equal(charge.category_id,undefined);
  assert.equal(classify({...charge,merchant:'Transfer to savings'},false,[]).txn_type,'transfer');
  assert.equal(classify({...charge,merchant:'Refund',amount_cents:10},false,[]).category_id,'inflow');
});
test('month-end bill estimates require three similar posted charges on one account',()=>{
  const rows=['2026-11-30','2026-12-31','2027-01-31'].map(txn_date=>({...charge,txn_date}));
  const today='2027-02-01';
  assert.equal(recurring(rows,today)[0].next,'2027-02-28');
  for(const change of [{is_pending:true},{account_id:'two'},{amount_cents:-3000},{txn_type:'transfer'}])
    assert.deepEqual(recurring([{...rows[0],...change},...rows.slice(1)],today),[]);
  assert.deepEqual(recurring(rows,'2027-04-01'),[]);
  assert.deepEqual(monthsThrough('2027-01'),['2026-08','2026-09','2026-10','2026-11','2026-12','2027-01']);
});
test('personal debt excludes credits, custodial accounts and inactive accounts',()=>{
  const card={is_active:true,is_liability:true,account_type:'credit_card',current_balance_cents:-1200};
  assert.deepEqual(debtTotals([card,{...card,account_type:'student_loan'},{...card,ownership:'custodial'},
    {...card,current_balance_cents:1200},{...card,is_active:false}]),{total:2400,cards:1200,other:1200});
});

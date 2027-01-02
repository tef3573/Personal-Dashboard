import { createServer } from 'vite';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

test('Finance combines manual and Plaid entries across overview, budget and ledger',async()=>{
  const vite = await createServer({configFile:false, server:{middlewareMode:true,hmr:false,ws:false},optimizeDeps:{noDiscovery:true}});
  const load = name=>vite.ssrLoadModule('/src/finance/'+name);
  const original=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  try {
    const {PlaidData}=await load('plaidData.ts');
    const {LedgerProvider,FinanceOverview}=await load('FinanceOverview.tsx');
    const {ReconciliationCenter}=await load('ReconciliationCenter.tsx');
    const {MonthlyBudgetTracker}=await load('MonthlyBudgetTracker.tsx');
    const {IncomeExpenseTracker}=await load('IncomeExpenseTracker.tsx');
    const {localDay}=await load('insights.ts');
    const today=localDay();
    const row={id:'local',txn_date:today,txn_type:'expense',amount_cents:-200,category_id:'cat-3'};
    const storage={
      mv_fin_ledger_v1:{transactions:[row]},
      mv_fin_budgets_v1:[{id:'budget',category_id:'cat-3',budget_month:today.slice(0,7)+'-01',limit_cents:10000}]
    };
    Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:key=>JSON.stringify(storage[key])}});
    const synced={...row,id:'bank',external_id:'b',category_id:null,merchant:'Kroger',amount_cents:-350};
    const value={accounts:[],snapshots:[],links:[],transactions:[synced,{...synced,id:'pending',is_pending:true}]};
    const render=component=>renderToStaticMarkup(h(PlaidData.Provider,{value},h(LedgerProvider,null,h(component))));
    assert.match(render(FinanceOverview),/\$5\.50/);
    assert.match(render(MonthlyBudgetTracker),/\$94\.50/);
    assert.match(render(IncomeExpenseTracker),/Auto · Groceries/);
    assert.match(render(ReconciliationCenter),/Financial Reconciliation Center/);
    synced.merchant='Zelle';
    assert.match(render(ReconciliationCenter),/Check payment type/);
    storage.mv_fin_labels_v1={bank:'card-payment',unrelated:'shopping'};
    assert.match(render(ReconciliationCenter),/Sync existing corrections|Corrected \(1\)/);
    assert.match(render(FinanceOverview),/\$2\.00/);
  } finally {
    if(original) Object.defineProperty(globalThis,'localStorage',original);
    else delete globalThis.localStorage;
    await vite.close();
  }
});

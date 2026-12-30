import React, { useState } from 'react';
import { IncomeExpenseTracker } from './IncomeExpenseTracker';
import { MonthlyBudgetTracker } from './MonthlyBudgetTracker';
import { NetWorthDashboard } from './NetWorthDashboard';

type FinanceTab = 'overview' | 'ledger' | 'budgets' | 'net-worth';

export const FinancialHeadquartersPage: React.FC = () => {
  const [tab, setTab] = useState<FinanceTab>('overview');

  return (
    <div className="mv-page">
      <header className="mv-page-header">
        <div>
          <h1>Financial Headquarters</h1>
          <p className="mv-muted">Cash flow, budgets, accounts, and net worth in one workspace.</p>
        </div>
        <nav className="mv-row" aria-label="Finance sections">
          <button type="button" onClick={() => setTab('overview')} aria-pressed={tab === 'overview'}>
            Overview
          </button>
          <button type="button" onClick={() => setTab('net-worth')} aria-pressed={tab === 'net-worth'}>
            Net Worth
          </button>
          <button type="button" onClick={() => setTab('ledger')} aria-pressed={tab === 'ledger'}>
            Ledger
          </button>
          <button type="button" onClick={() => setTab('budgets')} aria-pressed={tab === 'budgets'}>
            Budgets
          </button>
        </nav>
      </header>

      {tab === 'overview' && (
        <div className="mv-stack">
          <NetWorthDashboard />
          <IncomeExpenseTracker />
          <MonthlyBudgetTracker />
        </div>
      )}
      {tab === 'net-worth' && <NetWorthDashboard />}
      {tab === 'ledger' && <IncomeExpenseTracker />}
      {tab === 'budgets' && <MonthlyBudgetTracker />}
    </div>
  );
};

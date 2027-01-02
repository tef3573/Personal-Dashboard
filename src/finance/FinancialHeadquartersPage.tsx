import './finance.css';
import React, { useState } from 'react';
import { DebtAndTermsTracker } from './DebtAndTermsTracker';
import { HoldingsTracker } from './HoldingsTracker';
import { IncomeExpenseTracker } from './IncomeExpenseTracker';
import { IncomePlansTracker } from './IncomePlansTracker';
import { MonthlyBudgetTracker } from './MonthlyBudgetTracker';
import { NetWorthDashboard } from './NetWorthDashboard';
import { PlaidData, useBankData } from './plaidData';
import { PlaidConnectBar } from './PlaidConnectBar';
import { QuarterlyReviewsTracker } from './QuarterlyReviewsTracker';
import { SavingsGoalsTracker } from './SavingsGoalsTracker';

type FinanceTab =
  | 'overview'
  | 'net-worth'
  | 'ledger'
  | 'budgets'
  | 'debt'
  | 'goals'
  | 'holdings'
  | 'planning';

export const FinancialHeadquartersPage: React.FC = () => {
  const [tab, setTab] = useState<FinanceTab>('overview');
  const [syncNonce, setSyncNonce] = useState(0);

  const { bank, warning } = useBankData(syncNonce);
  return (
    <div className="mv-page">
      <header className="mv-page-header">
        <div>
          <h1>Financial Headquarters</h1>
          <p className="mv-muted">Cash flow, budgets, debt, goals, investments, and reviews.</p>
        </div>
        <PlaidConnectBar onSynced={() => setSyncNonce((n) => n + 1)} />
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
          <button type="button" onClick={() => setTab('debt')} aria-pressed={tab === 'debt'}>
            Debt
          </button>
          <button type="button" onClick={() => setTab('goals')} aria-pressed={tab === 'goals'}>
            Goals
          </button>
          <button type="button" onClick={() => setTab('holdings')} aria-pressed={tab === 'holdings'}>
            Holdings
          </button>
          <button type="button" onClick={() => setTab('planning')} aria-pressed={tab === 'planning'}>
            Planning
          </button>
        </nav>
      </header>
      {warning && <p role="alert">{warning}</p>}
      <PlaidData.Provider value={bank}>

      {tab === 'overview' && (
        <div className="mv-stack">
          <NetWorthDashboard />
          <IncomeExpenseTracker />
          <MonthlyBudgetTracker />
          <DebtAndTermsTracker />
          <SavingsGoalsTracker />
          <HoldingsTracker />
          <IncomePlansTracker />
          <QuarterlyReviewsTracker />
        </div>
      )}
      {tab === 'net-worth' && <NetWorthDashboard />}
      {tab === 'ledger' && <IncomeExpenseTracker />}
      {tab === 'budgets' && <MonthlyBudgetTracker />}
      {tab === 'debt' && <DebtAndTermsTracker />}
      {tab === 'goals' && <SavingsGoalsTracker />}
      {tab === 'holdings' && <HoldingsTracker />}
      {tab === 'planning' && (
        <div className="mv-stack">
          <IncomePlansTracker />
          <QuarterlyReviewsTracker />
        </div>
      )}
      </PlaidData.Provider>
    </div>
  );
};

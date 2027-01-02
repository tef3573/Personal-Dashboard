import { ReconciliationCenter } from './ReconciliationCenter';
import { FinanceOverview, LedgerProvider } from './FinanceOverview';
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
  | 'reconcile'
  | 'ledger'
  | 'budgets'
  | 'debt'
  | 'goals'
  | 'holdings'
  | 'planning';

export const FinancialHeadquartersPage: React.FC = () => {
  const [tab, setTab] = useState<FinanceTab>('overview');
  const [syncNonce, setSyncNonce] = useState(0);

  const { bank, warning, user } = useBankData(syncNonce);
  const healthy = bank.links.filter(link => link.status === 'active' && !link.background_error);
  const latest = bank.links.map(link => link.last_background_sync).filter(Boolean).sort().pop();
  return (
    <div className="mv-page">
      <header className="mv-page-header">
        <div>
          <h1>Financial Headquarters</h1>
          <p className="mv-muted">Cash flow, budgets, debt, goals, investments, and reviews.</p>
        </div>
        <PlaidConnectBar onSynced={() => setSyncNonce((n) => n + 1)} />
        {bank.links.length > 0 && (
          <details style={{ flexBasis: '100%' }}>
            <summary style={{ cursor: 'pointer' }}>
              {healthy.length} of {bank.links.length} connections active · {latest
                ? 'Latest background sync ' + new Date(latest).toLocaleString('en-US')
                : 'Waiting for first background sync'}
            </summary>
            {bank.links.map(link => (
              <p key={link.id} className="mv-muted">
                <strong>{link.institution_name}</strong> · {link.status === 'disconnected'
                  ? 'Disconnected'
                  : link.background_error === 'reauthorize' || link.status === 'needs_reauth'
                    ? 'Bank sign-in required'
                    : link.background_error ? 'Sync delayed · Retrying automatically' : 'Active'}
                {' · '}{link.last_synced_at
                  ? 'Last synced ' + new Date(link.last_synced_at).toLocaleString('en-US')
                  : 'Waiting for first sync'}
              </p>
            ))}
          </details>
        )}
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
          <button type="button" onClick={() => setTab('reconcile')} aria-pressed={tab === 'reconcile'}>
            Reconcile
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
      <LedgerProvider key={user} user={user}>

      {tab === 'overview' && (
        <div className="mv-stack">
          <FinanceOverview />
          <MonthlyBudgetTracker />
        </div>
      )}
      {tab === 'net-worth' && <NetWorthDashboard />}
      {tab === 'reconcile' && <ReconciliationCenter />}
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
      </LedgerProvider>
      </PlaidData.Provider>
    </div>
  );
};

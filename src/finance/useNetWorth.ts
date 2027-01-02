import { useContext } from 'react';
import { PlaidData } from './plaidData';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { FinBalanceSnapshot, NetWorthSummary } from './netWorthTypes';
import type { FinAccount, FinAccountType, FinOwnership } from './types';

const LEDGER_STORAGE_KEY = 'mv_fin_ledger_v1';
const SNAPSHOTS_STORAGE_KEY = 'mv_fin_snapshots_v1';

const LIABILITY_TYPES = new Set<FinAccountType>([
  'credit_card',
  'student_loan',
  'auto_loan',
  'other_liability',
]);

function loadAccounts(): FinAccount[] {
  try {
    const raw = localStorage.getItem(LEDGER_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { accounts?: FinAccount[] };
      if (parsed.accounts && parsed.accounts.length > 0) return parsed.accounts;
    }
  } catch {
    // ignore storage errors
  }
  return [
    {
      id: 'local-checking',
      name: 'Main Checking',
      institution: 'Primary Bank',
      account_type: 'checking',
      is_liability: false,
      ownership: 'personal',
      currency: 'USD',
      current_balance_cents: 0,
      is_active: true,
    },
  ];
}

function loadSnapshots(): FinBalanceSnapshot[] {
  try {
    const raw = localStorage.getItem(SNAPSHOTS_STORAGE_KEY);
    if (raw) return JSON.parse(raw) as FinBalanceSnapshot[];
  } catch {
    // ignore storage errors
  }
  return [];
}

function saveAccountsToLedger(accounts: FinAccount[]) {
  try {
    const raw = localStorage.getItem(LEDGER_STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
    localStorage.setItem(LEDGER_STORAGE_KEY, JSON.stringify({ ...parsed, accounts }));
  } catch {
    // ignore storage errors
  }
}

export interface UpsertAccountInput {
  name: string;
  institution?: string;
  account_type: FinAccountType;
  ownership: FinOwnership;
  current_balance_cents: number;
}

export function useNetWorth() {
  const [accounts, setAccounts] = useState<FinAccount[]>(() => loadAccounts());
  const [snapshots, setSnapshots] = useState<FinBalanceSnapshot[]>(() => loadSnapshots());

  useEffect(() => {
    saveAccountsToLedger(accounts);
  }, [accounts]);

  useEffect(() => {
    try {
      localStorage.setItem(SNAPSHOTS_STORAGE_KEY, JSON.stringify(snapshots));
    } catch {
      // ignore storage errors
    }
  }, [snapshots]);

  const addAccount = useCallback((input: UpsertAccountInput) => {
    const isLiability = LIABILITY_TYPES.has(input.account_type);
    const balanceCents = isLiability
      ? -Math.abs(Math.round(input.current_balance_cents))
      : Math.round(input.current_balance_cents);

    const id =
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : String(Date.now());

    const acct: FinAccount = {
      id,
      name: input.name.trim(),
      institution: input.institution?.trim() || null,
      account_type: input.account_type,
      is_liability: isLiability,
      ownership: input.ownership,
      currency: 'USD',
      current_balance_cents: balanceCents,
      is_active: true,
    };

    const today = new Date().toISOString().slice(0, 10);
    setAccounts((prev) => [...prev, acct]);
    setSnapshots((prev) => [
      ...prev,
      {
        id: `${id}-${today}`,
        account_id: id,
        snapshot_date: today,
        balance_cents: balanceCents,
        source: 'manual',
      },
    ]);
  }, []);

  const recordSnapshot = useCallback(
    (accountId: string, balanceCents: number, snapshotDate: string) => {
      const acct = accounts.find((a) => a.id === accountId);
      const signedBalance = acct?.is_liability
        ? -Math.abs(Math.round(balanceCents))
        : Math.round(balanceCents);

      setAccounts((prev) =>
        prev.map((a) =>
          a.id === accountId ? { ...a, current_balance_cents: signedBalance } : a
        )
      );

      setSnapshots((prev) => {
        const idx = prev.findIndex(
          (s) => s.account_id === accountId && s.snapshot_date === snapshotDate
        );
        const nextRow: FinBalanceSnapshot = {
          id: idx >= 0 ? prev[idx].id : `${accountId}-${snapshotDate}`,
          account_id: accountId,
          snapshot_date: snapshotDate,
          balance_cents: signedBalance,
          source: 'manual',
        };
        if (idx >= 0) {
          const copy = [...prev];
          copy[idx] = nextRow;
          return copy;
        }
        return [...prev, nextRow];
      });
    },
    [accounts]
  );

  const bank = useContext(PlaidData);
  const allAccounts = useMemo(() => [...accounts, ...bank.accounts], [accounts, bank]);
  const summary = useMemo<NetWorthSummary>(() => {
    let personalAssetsCents = 0;
    let personalLiabilitiesCents = 0;
    let custodialTotalCents = 0;

    for (const a of allAccounts) {
      if (!a.is_active) continue;
      if (a.ownership === 'custodial') {
        custodialTotalCents += a.current_balance_cents;
        continue;
      }
      if (a.is_liability || LIABILITY_TYPES.has(a.account_type) || a.current_balance_cents < 0) {
        personalLiabilitiesCents += Math.abs(a.current_balance_cents);
      } else {
        personalAssetsCents += a.current_balance_cents;
      }
    }

    const personalNetWorthCents = personalAssetsCents - personalLiabilitiesCents;
    return {
      personalAssetsCents,
      personalLiabilitiesCents,
      personalNetWorthCents,
      custodialTotalCents,
      combinedTotalCents: personalNetWorthCents + custodialTotalCents,
    };
  }, [allAccounts]);

  const history = useMemo(() => {
    const byDate = new Map<string, number>();
    const sorted = [...snapshots, ...bank.snapshots].sort((a, b) => a.snapshot_date.localeCompare(b.snapshot_date));
    const latestByAccount = new Map<string, number>();

    for (const snap of sorted) {
      latestByAccount.set(snap.account_id, snap.balance_cents);
      const acct = allAccounts.find((a) => a.id === snap.account_id);
      if (acct?.ownership === 'custodial') continue;
      let total = 0;
      for (const [accId, bal] of latestByAccount.entries()) {
        const meta = allAccounts.find((a) => a.id === accId);
        if (meta && meta.ownership !== 'custodial' && meta.is_active) {
          total += bal;
        }
      }
      byDate.set(snap.snapshot_date, total);
    }

    return Array.from(byDate.entries()).map(([date, netWorthCents]) => ({
      date,
      netWorthCents,
    }));
  }, [allAccounts, snapshots, bank]);

  return {
    accounts: allAccounts,
    manualAccounts: accounts,
    snapshots,
    summary,
    history,
    addAccount,
    recordSnapshot,
  };
}

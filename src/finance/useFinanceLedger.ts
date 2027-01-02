import { classify, extraCategories, merchantHints } from './insights';
import { createContext, useContext, useMemo, useCallback, useEffect, useState } from 'react';
import { PlaidData } from './plaidData';
import type { FinAccount, FinCategory, FinTransaction, FinTxnType } from './types';

const STORAGE_KEY = 'mv_fin_ledger_v1';

const DEFAULT_CATEGORIES: Omit<FinCategory, 'id'>[] = [
  { name: 'Salary / Stipend', kind: 'income', color: '#3b6e5c', sort_order: 1 },
  { name: 'Internship Pay', kind: 'income', color: '#5c8d76', sort_order: 2 },
  { name: 'Groceries', kind: 'expense', color: '#7a2e43', sort_order: 3 },
  { name: 'Dining & Coffee', kind: 'expense', color: '#9c4a5e', sort_order: 4 },
  { name: 'Housing & Utilities', kind: 'expense', color: '#4d3b5c', sort_order: 5 },
  { name: 'Transit', kind: 'expense', color: '#4a6572', sort_order: 6 },
  { name: 'Health & Wellness', kind: 'expense', color: '#2f6f6d', sort_order: 7 },
  { name: 'Transfer', kind: 'transfer', color: '#6b7280', sort_order: 8 },
];

const DEFAULT_ACCOUNTS: FinAccount[] = [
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

interface PersistedState {
  accounts: FinAccount[];
  categories: FinCategory[];
  transactions: FinTransaction[];
}

function loadLocal(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const saved = JSON.parse(raw);
      return {
        accounts: saved.accounts ?? DEFAULT_ACCOUNTS,
        transactions: saved.transactions ?? [],
        categories: saved.categories ?? DEFAULT_CATEGORIES.map((c,i)=>({...c,id:'cat-'+(i+1)})),
      };
    }
  } catch {
    // ignore storage errors
  }
  return {
    accounts: DEFAULT_ACCOUNTS,
    categories: DEFAULT_CATEGORIES.map((c, idx) => ({ ...c, id: `cat-${idx + 1}` })),
    transactions: [],
  };
}

export interface NewTransactionInput {
  account_id: string;
  category_id: string | null;
  txn_date: string;
  amount_cents: number; // positive magnitude from UI; hook signs it by txn_type
  txn_type: FinTxnType;
  merchant?: string;
  description?: string;
  is_pending?: boolean;
  notes?: string;
}

export function useLedgerState() {
  const [state, setState] = useState<PersistedState>(() => loadLocal());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage errors
    }
  }, [state]);

  const addTransaction = useCallback(async (input: NewTransactionInput) => {
    setError(null);
    const magnitude = Math.abs(Math.round(input.amount_cents));
    const signedCents = input.txn_type === 'expense' ? -magnitude : magnitude;

    const entry: FinTransaction = {
      id: typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : String(Date.now()),
      account_id: input.account_id,
      category_id: input.category_id,
      external_id: null,
      txn_date: input.txn_date,
      amount_cents: signedCents,
      merchant: input.merchant?.trim() || null,
      description: input.description?.trim() || null,
      txn_type: input.txn_type,
      is_pending: Boolean(input.is_pending),
      notes: input.notes?.trim() || null,
      created_at: new Date().toISOString(),
    };

    setState((prev) => ({
      ...prev,
      transactions: [entry, ...prev.transactions],
      accounts: prev.accounts.map((acct) =>
        acct.id === input.account_id
          ? { ...acct, current_balance_cents: acct.current_balance_cents + signedCents }
          : acct
      ),
    }));
  }, []);

  const deleteTransaction = useCallback((id: string) => {
    setState((prev) => {
      const target = prev.transactions.find((t) => t.id === id);
      if (!target) return prev;
      return {
        ...prev,
        transactions: prev.transactions.filter((t) => t.id !== id),
        accounts: prev.accounts.map((acct) =>
          acct.id === target.account_id
            ? { ...acct, current_balance_cents: acct.current_balance_cents - target.amount_cents }
            : acct
        ),
      };
    });
  }, []);

  const addCategory = useCallback((name: string, kind: FinCategory['kind']) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    setState((prev) => ({
      ...prev,
      categories: [
        ...prev.categories,
        {
          id: typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : String(Date.now()),
          name: trimmed,
          kind,
          color: null,
          sort_order: prev.categories.length + 1,
        },
      ],
    }));
  }, []);

  const refresh = useCallback(() => {
    setLoading(true);
    setState(loadLocal());
    setLoading(false);
  }, []);

  const bank = useContext(PlaidData);
  const setAccounts = useCallback((change: (accounts:FinAccount[])=>FinAccount[]) => {
    setState(prev=>({...prev, accounts:change(prev.accounts)}));
  }, []);
  const [overrides,setOverrides] = useState<Record<string,string>>(()=>{
    try { return JSON.parse(localStorage.getItem('mv_fin_labels_v1') || '{}') ?? {}; }
    catch { return {}; }
  });
  function saveLabels(next:Record<string,string>) {
    setOverrides(next);
    try { localStorage.setItem('mv_fin_labels_v1',JSON.stringify(next)); }
    catch { setError('Category changes will only last for this session.'); }
  }
  function categorize(id:string, value:string) {
    const next = {...overrides};
    if (value) next[id]=value;
    else delete next[id];
    saveLabels(next);
  }
  function applySuggestions(labels:Record<string,string>) {
    saveLabels({...labels,...overrides});
  }
  const accounts = useMemo(()=>[...state.accounts,...bank.accounts],[state.accounts,bank.accounts]);
  const categories = useMemo(()=>[...state.categories,...extraCategories],[state.categories]);
  const transactions = useMemo(()=>{
    const liabilities = new Set(bank.accounts.filter(a=>a.is_liability).map(a=>a.id));
    const hint = merchantHints(bank.transactions);
    const synced = bank.transactions.map(t=>{
      const auto = classify(t,liabilities.has(t.account_id),categories,overrides[t.id]);
      const learned = !overrides[t.id] && auto.txn_type==='expense' && hint(t);
      return learned ? {...auto,category_id:learned,review_reason:undefined} : auto;
    });
    return [...state.transactions,...synced].sort((a,b)=>b.txn_date.localeCompare(a.txn_date));
  },[state.transactions,bank,categories,overrides]);
  return {
    manualAccounts: state.accounts, accounts, categories, transactions, setAccounts, categorize, overrides, applySuggestions,
    loading,
    error,
    addTransaction,
    deleteTransaction,
    addCategory,
    refresh,
  };
}

export const LedgerContext = createContext<ReturnType<typeof useLedgerState> | null>(null);
export function useFinanceLedger() {
  const ledger = useContext(LedgerContext);
  if (!ledger) throw new Error('Finance ledger provider missing');
  return ledger;
}

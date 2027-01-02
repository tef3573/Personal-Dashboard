import { createContext, useEffect, useState } from 'react';
import { supabase } from '../supabase/supabase';
import type { FinAccount, FinTransaction } from './types';
import type { FinBalanceSnapshot } from './netWorthTypes';

interface BankData {
  accounts: FinAccount[];
  transactions: FinTransaction[];
  snapshots: FinBalanceSnapshot[];
}
const empty: BankData = { accounts: [], transactions: [], snapshots: [] };
export const PlaidData = createContext(empty);

async function readBankData(user: string) {
  async function rows<T>(table: string, column: string, value: string | string[]) {
    const result: T[] = [];
    while (true) {
      const query = supabase!.from(table).select('*').eq('user_id', user);
      const filtered = Array.isArray(value) ? query.in(column, value) : query.eq(column, value);
      const { data, error } = await filtered.order('id').range(result.length, result.length + 499);
      if (error) throw error;
      result.push(...(data as T[]));
      if (data.length < 500) return result;
    }
  }
  const links = await rows<{id:string}>('fin_connections','provider','plaid');
  if (!links.length) return empty;
  const accounts = await rows<FinAccount>('fin_accounts','connection_id',links.map(l => l.id));
  if (!accounts.length) return empty;
  const ids = accounts.map(a => a.id);
  const [transactions, snapshots] = await Promise.all([
    rows<FinTransaction>('fin_transactions','source','plaid'),
    rows<FinBalanceSnapshot>('fin_balance_snapshots','account_id',ids),
  ]);
  return { accounts, transactions, snapshots };
}

export function useBankData(refresh: number) {
  const [user, setUser] = useState('');
  const [bank, setBank] = useState(empty);
  const [warning, setWarning] = useState('');
  useEffect(() => {
    const subscription = supabase?.auth.onAuthStateChange((_, session) => {
      setUser(session?.user.id ?? '');
    }).data.subscription;
    return () => subscription?.unsubscribe();
  }, []);
  useEffect(() => {
    let active = true;
    setBank(empty);
    setWarning('');
    if (user) readBankData(user).then(data => {
      if (active) setBank(data);
    }).catch(() => {
      if (active) setWarning('Bank data could not load. Totals include only local entries. Reload to retry.');
    });
    return () => { active = false; };
  }, [user, refresh]);
  return { bank, warning };
}

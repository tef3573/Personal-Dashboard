import { createContext, useEffect, useState } from 'react';
import { supabase } from '../supabase/supabase';
import type { FinAccount, FinTransaction } from './types';
import type { FinBalanceSnapshot } from './netWorthTypes';

interface Connection {
  id: string;
  institution_name: string;
  status: string;
  last_synced_at: string | null;
  last_background_sync: string | null;
  background_error: string | null;
}

interface BankData {
  links: Connection[];
  accounts: FinAccount[];
  transactions: FinTransaction[];
  snapshots: FinBalanceSnapshot[];
}
const empty: BankData = { links: [], accounts: [], transactions: [], snapshots: [] };
export const PlaidData = createContext(empty);

async function readBankData(user: string, links: Connection[]) {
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
  if (!links.length) return empty;
  const accounts = await rows<FinAccount>('fin_accounts','connection_id',links.map(l => l.id));
  if (!accounts.length) return { ...empty, links };
  const ids = accounts.map(a => a.id);
  const [transactions, snapshots] = await Promise.all([
    rows<FinTransaction>('fin_transactions','source','plaid'),
    rows<FinBalanceSnapshot>('fin_balance_snapshots','account_id',ids),
  ]);
  return { accounts, transactions, snapshots, links };
}

export function useBankData(refresh: number) {
  const [user, setUser] = useState('');
  const [bank, setBank] = useState(empty);
  const [warning, setWarning] = useState('');
  useEffect(() => {
    const subscription = supabase?.auth.onAuthStateChange((_, session) => {
      const next=session?.user.id ?? '';
      if (next!==user) {
        setBank(empty);
        setUser(next);
      }
    }).data.subscription;
    return () => subscription?.unsubscribe();
  }, [user]);
  useEffect(() => {
    let active = true;
    setBank(empty);
    setWarning('');
    if (!user || !supabase) return;
    const client = supabase;
    let version = '';
    let busy = false;
    // Fetch only connection metadata until a sync or status change occurs.
    async function check() {
      if (busy || document.hidden) return;
      busy = true;
      try {
        const { data, error } = await client.from('fin_connections')
          .select('id,institution_name,status,last_synced_at,last_background_sync,background_error')
          .eq('user_id', user).eq('provider', 'plaid').order('id');
        if (error) throw error;
        const next = JSON.stringify(data);
        if (active && version !== next) {
          const updated = await readBankData(user, data);
          if (active) setBank(updated);
          version = next;
        }
        if (active) setWarning('');
      } catch {
        if (active) setWarning('Bank data could not refresh. Totals may be incomplete. Retrying automatically.');
      } finally {
        busy = false;
      }
    }
    void check();
    const timer = window.setInterval(check, 60000);
    document.addEventListener('visibilitychange', check);
    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', check);
    };
  }, [user, refresh]);
  return { bank, warning, user };
}

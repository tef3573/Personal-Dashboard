import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '../supabase/supabase';
import type { FinTransaction } from './types';

interface Correction {
  transaction_id: string;
  category: string | null;
  revision: number;
  updated_at: string;
}
type Labels = Record<string,string>;
type Records = Record<string,Correction>;

function localLabels(): Labels {
  try { return JSON.parse(localStorage.getItem('mv_fin_labels_v1') || '{}') ?? {}; }
  catch { return {}; }
}

// The provider is keyed by signed-in user. No bank data is copied into browser storage.
export function useCorrections(user: string, transactions: FinTransaction[]) {
  const [records,setRecords] = useState<Records>({});
  const [legacy] = useState(localLabels);
  const [ready,setReady] = useState(false);
  const [saving,setSaving] = useState(false);
  const [warning,setWarning] = useState('');
  const [notice,setNotice] = useState('');
  const writing = useRef(false);
  const fetching = useRef(false);
  const generation = useRef(0);

  const reload = useCallback(async () => {
    if (!user || !supabase || fetching.current || writing.current || document.hidden) return;
    const request = generation.current;
    fetching.current = true;
    try {
      const next: Records = {};
      for (let start=0; ; start+=500) {
        const {data,error} = await supabase.from('fin_corrections')
          .select('transaction_id,category,revision,updated_at')
          .eq('user_id',user).order('transaction_id').range(start,start+499);
        if (error) throw error;
        for (const row of data) next[row.transaction_id]=row;
        if (data.length<500) break;
      }
      if (request!==generation.current) return;
      setRecords(next);
      setWarning('');
      setReady(true);
    } catch {
      if (request===generation.current) {
        setReady(false);
        setWarning('Corrections could not refresh. Totals may be incomplete. Retrying automatically.');
      }
    } finally { fetching.current=false; }
  },[user]);

  useEffect(()=>{
    void reload();
    const timer=window.setInterval(reload,15000);
    document.addEventListener('visibilitychange',reload);
    window.addEventListener('focus',reload);
    return ()=>{
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange',reload);
      window.removeEventListener('focus',reload);
    };
  },[reload]);

  // Only offer old labels for transactions in this user's Plaid ledger.
  // Reset markers take precedence over legacy values, even on an older device.
  const {overrides,localOnly}=useMemo(()=>{
    const overrides:Labels={}, localOnly:Labels={};
    for (const t of transactions) {
      const saved=records[t.id];
      if (saved?.category) overrides[t.id]=saved.category;
      else if (!saved && legacy[t.id]) localOnly[t.id]=overrides[t.id]=legacy[t.id];
    }
    return {overrides,localOnly};
  },[legacy,records,transactions]);

  async function save(labels:Labels) {
    if (!ready || !supabase || writing.current) return false;
    const changes=Object.entries(labels).map(([id,value])=>({
      transaction_id:id,category:value || null,revision:records[id]?.revision ?? 0,
    }));
    if (!changes.length) return false;
    writing.current=true;
    generation.current++;
    setSaving(true);
    setNotice('');
    try {
      const {data,error}=await supabase.rpc('mv_save_corrections',{changes});
      if (error || data?.length!==changes.length) throw error;
      setRecords(prev=>{
        const next={...prev};
        for (const row of data as Correction[]) next[row.transaction_id]=row;
        return next;
      });
      setNotice('Saved to your account.');
      return true;
    } catch (err) {
      const conflict=(err as {code?:string})?.code==='40001';
      setNotice(conflict ? 'Another device changed this entry. Refreshing the latest labels. Review before retrying.'
        : 'Could not confirm the save. Refreshing corrections. Check your selection before retrying.');
      setReady(false);
      return false;
    } finally {
      writing.current=false;
      setSaving(false);
      void reload();
    }
  }

  return {records,overrides,localOnly,ready,saving,warning,notice,reload,save};
}

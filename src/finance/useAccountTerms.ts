import { useCallback, useEffect, useState } from 'react';
import type { FinAccountTerms } from './accountTermsTypes';

const TERMS_STORAGE_KEY = 'mv_fin_account_terms_v1';

function loadTerms(): FinAccountTerms[] {
  try {
    const raw = localStorage.getItem(TERMS_STORAGE_KEY);
    if (raw) return JSON.parse(raw) as FinAccountTerms[];
  } catch {
    // ignore storage errors
  }
  return [];
}

export function useAccountTerms() {
  const [termsList, setTermsList] = useState<FinAccountTerms[]>(() => loadTerms());

  useEffect(() => {
    try {
      localStorage.setItem(TERMS_STORAGE_KEY, JSON.stringify(termsList));
    } catch {
      // ignore storage errors
    }
  }, [termsList]);

  const upsertTerms = useCallback((next: FinAccountTerms) => {
    setTermsList((prev) => {
      const idx = prev.findIndex((t) => t.account_id === next.account_id);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = next;
        return copy;
      }
      return [...prev, next];
    });
  }, []);

  const getTerms = useCallback(
    (accountId: string) => termsList.find((t) => t.account_id === accountId) ?? null,
    [termsList]
  );

  return { termsList, getTerms, upsertTerms };
}

import { useCallback, useEffect, useMemo, useState } from 'react';
import type { BudgetProgressRow, FinBudget } from './budgetTypes';
import { toMonthStart } from './budgetTypes';
import type { FinCategory, FinTransaction } from './types';

const BUDGETS_STORAGE_KEY = 'mv_fin_budgets_v1';
const LEDGER_STORAGE_KEY = 'mv_fin_ledger_v1';

function loadBudgets(): FinBudget[] {
  try {
    const raw = localStorage.getItem(BUDGETS_STORAGE_KEY);
    if (raw) return JSON.parse(raw) as FinBudget[];
  } catch {
    // ignore storage errors
  }
  return [];
}

function loadLedgerSnapshot(): { categories: FinCategory[]; transactions: FinTransaction[] } {
  try {
    const raw = localStorage.getItem(LEDGER_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { categories?: FinCategory[]; transactions?: FinTransaction[] };
      return {
        categories: parsed.categories ?? [],
        transactions: parsed.transactions ?? [],
      };
    }
  } catch {
    // ignore storage errors
  }
  return { categories: [], transactions: [] };
}

function previousMonthStart(monthStart: string): string {
  const [y, m] = monthStart.split('-').map(Number);
  const d = new Date(Date.UTC(y, (m || 1) - 2, 1));
  return d.toISOString().slice(0, 10);
}

export function useFinanceBudgets(activeMonthYm: string) {
  const [budgets, setBudgets] = useState<FinBudget[]>(() => loadBudgets());
  const [ledger, setLedger] = useState(() => loadLedgerSnapshot());

  useEffect(() => {
    try {
      localStorage.setItem(BUDGETS_STORAGE_KEY, JSON.stringify(budgets));
    } catch {
      // ignore storage errors
    }
  }, [budgets]);

  const refreshLedger = useCallback(() => {
    setLedger(loadLedgerSnapshot());
  }, []);

  const expenseCategories = useMemo(
    () => ledger.categories.filter((c) => c.kind === 'expense' || c.kind === 'savings'),
    [ledger.categories]
  );

  const upsertBudget = useCallback((input: Omit<FinBudget, 'id'>) => {
    const monthStart = toMonthStart(input.budget_month);
    const limitCents = Math.max(0, Math.round(input.limit_cents));

    setBudgets((prev) => {
      const idx = prev.findIndex(
        (b) => b.category_id === input.category_id && b.budget_month === monthStart
      );
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], limit_cents: limitCents, rollover: input.rollover };
        return next;
      }
      const id =
        typeof crypto !== 'undefined' && 'randomUUID' in crypto
          ? crypto.randomUUID()
          : String(Date.now());
      return [...prev, { ...input, id, budget_month: monthStart, limit_cents: limitCents }];
    });
  }, []);

  const deleteBudget = useCallback((id: string) => {
    setBudgets((prev) => prev.filter((b) => b.id !== id));
  }, []);

  const progressRows = useMemo<BudgetProgressRow[]>(() => {
    const monthStart = toMonthStart(activeMonthYm);
    const ymPrefix = monthStart.slice(0, 7);
    const prevMonthStart = previousMonthStart(monthStart);
    const prevYmPrefix = prevMonthStart.slice(0, 7);

    const categoryMap = new Map(ledger.categories.map((c) => [c.id, c.name]));

    const spentByCategoryMonth = (categoryId: string, ym: string) =>
      ledger.transactions
        .filter(
          (t) =>
            t.category_id === categoryId &&
            t.txn_date.startsWith(ym) &&
            (t.txn_type === 'expense' || t.amount_cents < 0)
        )
        .reduce((sum, t) => sum + Math.abs(t.amount_cents), 0);

    return budgets
      .filter((b) => b.budget_month === monthStart)
      .map((budget) => {
        const spentCents = spentByCategoryMonth(budget.category_id, ymPrefix);
        let rolloverInCents = 0;

        if (budget.rollover) {
          const prevBudget = budgets.find(
            (b) => b.category_id === budget.category_id && b.budget_month === prevMonthStart
          );
          if (prevBudget) {
            const prevSpent = spentByCategoryMonth(budget.category_id, prevYmPrefix);
            rolloverInCents = Math.max(0, prevBudget.limit_cents - prevSpent);
          }
        }

        const effectiveLimitCents = budget.limit_cents + rolloverInCents;
        const remainingCents = effectiveLimitCents - spentCents;
        const utilizationPct =
          effectiveLimitCents > 0 ? Math.round((spentCents / effectiveLimitCents) * 100) : 0;

        return {
          budget,
          categoryName: categoryMap.get(budget.category_id) ?? 'Category',
          spentCents,
          rolloverInCents,
          effectiveLimitCents,
          remainingCents,
          utilizationPct,
        };
      });
  }, [activeMonthYm, budgets, ledger.categories, ledger.transactions]);

  const totals = useMemo(() => {
    const budgetedCents = progressRows.reduce((s, r) => s + r.effectiveLimitCents, 0);
    const spentCents = progressRows.reduce((s, r) => s + r.spentCents, 0);
    return {
      budgetedCents,
      spentCents,
      remainingCents: budgetedCents - spentCents,
    };
  }, [progressRows]);

  return {
    expenseCategories,
    progressRows,
    totals,
    upsertBudget,
    deleteBudget,
    refreshLedger,
  };
}

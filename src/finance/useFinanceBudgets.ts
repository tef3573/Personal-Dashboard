import { useCallback, useEffect, useMemo, useState } from 'react';
import type { BudgetProgressRow, FinBudget } from './budgetTypes';
import { toMonthStart } from './budgetTypes';
import { useFinanceLedger } from './useFinanceLedger';
import { cashFlow } from './insights';

const BUDGETS_STORAGE_KEY = 'mv_fin_budgets_v1';


function loadBudgets(): FinBudget[] {
  try {
    const raw = localStorage.getItem(BUDGETS_STORAGE_KEY);
    if (raw) return JSON.parse(raw) as FinBudget[];
  } catch {
    // ignore storage errors
  }
  return [];
}

function previousMonthStart(monthStart: string): string {
  const [y, m] = monthStart.split('-').map(Number);
  const d = new Date(Date.UTC(y, (m || 1) - 2, 1));
  return d.toISOString().slice(0, 10);
}

export function useFinanceBudgets(activeMonthYm: string) {
  const [budgets, setBudgets] = useState<FinBudget[]>(() => loadBudgets());
  const ledger = useFinanceLedger();

  useEffect(() => {
    try {
      localStorage.setItem(BUDGETS_STORAGE_KEY, JSON.stringify(budgets));
    } catch {
      // ignore storage errors
    }
  }, [budgets]);

  const expenseCategories = useMemo(
    () => ledger.categories.filter((c) => c.kind === 'expense' || c.kind === 'savings'),
    [ledger.categories]
  );

  const upsertBudget = useCallback((input: Omit<FinBudget, 'id'>) => {
    const monthStart = toMonthStart(input.budget_month.slice(0,7));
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

    const current = cashFlow(ledger.transactions.filter(t=>t.txn_date.startsWith(ymPrefix)));
    const prior = cashFlow(ledger.transactions.filter(t=>t.txn_date.startsWith(prevYmPrefix)));

    return budgets
      .filter((b) => b.budget_month === monthStart)
      .map((budget) => {
        const spentCents = current.spending.get(budget.category_id) ?? 0;
        let rolloverInCents = 0;

        if (budget.rollover) {
          const prevBudget = budgets.find(
            (b) => b.category_id === budget.category_id && b.budget_month === prevMonthStart
          );
          if (prevBudget) {
            const prevSpent = prior.spending.get(budget.category_id) ?? 0;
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
    const allSpent = cashFlow(ledger.transactions.filter(t=>t.txn_date.startsWith(activeMonthYm))).expenseCents;
    return {
      outside: allSpent - spentCents,
      budgetedCents,
      spentCents,
      remainingCents: budgetedCents - spentCents,
    };
  }, [progressRows, ledger.transactions, activeMonthYm]);

  return {
    expenseCategories,
    progressRows,
    totals,
    upsertBudget,
    deleteBudget,

  };
}

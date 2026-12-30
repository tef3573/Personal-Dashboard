export interface FinBudget {
  id: string;
  category_id: string;
  budget_month: string; // YYYY-MM-01
  limit_cents: number;
  rollover: boolean;
}

export interface BudgetProgressRow {
  budget: FinBudget;
  categoryName: string;
  spentCents: number;
  rolloverInCents: number;
  effectiveLimitCents: number;
  remainingCents: number;
  utilizationPct: number;
}

export function toMonthStart(monthYm: string): string {
  const normalized = /^\d{4}-\d{2}$/.test(monthYm)
    ? `${monthYm}-01`
    : `${new Date().toISOString().slice(0, 7)}-01`;
  return normalized;
}

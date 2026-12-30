export interface FinAccountTerms {
  account_id: string;
  apr_bps: number | null; // e.g. 1999 = 19.99%
  credit_limit_cents: number | null;
  minimum_payment_cents: number | null;
  due_day_of_month: number | null; // 1..31
  statement_close_day: number | null; // 1..31
  loan_servicer: string | null;
  repayment_plan: string | null;
  is_subsidized: boolean | null;
  original_principal_cents: number | null;
  payoff_target_date: string | null; // YYYY-MM-DD
}

export function percentToBps(input: string): number | null {
  const cleaned = input.replace(/[^0-9.-]/g, '').trim();
  if (!cleaned) return null;
  const parsed = Number(cleaned);
  if (!Number.isFinite(parsed) || parsed < 0) return null;
  return Math.round(parsed * 100);
}

export function formatBps(bps: number | null): string {
  if (bps === null) return '—';
  return `${(bps / 100).toFixed(2)}%`;
}

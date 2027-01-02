export type FinAccountType =
  | 'checking'
  | 'savings'
  | 'cash'
  | 'investment'
  | 'retirement'
  | 'custodial'
  | 'property'
  | 'other_asset'
  | 'credit_card'
  | 'student_loan'
  | 'auto_loan'
  | 'other_liability';

export type FinOwnership = 'personal' | 'custodial' | 'joint';
export type FinCategoryKind = 'income' | 'expense' | 'transfer' | 'savings';
export type FinTxnType = 'income' | 'expense' | 'transfer';

export interface FinAccount {
  id: string;
  name: string;
  institution: string | null;
  account_type: FinAccountType;
  is_liability: boolean;
  ownership: FinOwnership;
  currency: string;
  current_balance_cents: number;
  is_active: boolean;
}

export interface FinCategory {
  id: string;
  name: string;
  kind: FinCategoryKind;
  color: string | null;
  sort_order: number;
}

export interface FinTransaction {
  id: string;
  account_id: string;
  category_id: string | null;
  external_id: string | null;
  rocket_category?: string | null;
  review_reason?: string;
  txn_date: string; // YYYY-MM-DD
  amount_cents: number; // + inflow, - outflow
  merchant: string | null;
  description: string | null;
  txn_type: FinTxnType;
  is_pending: boolean;
  notes: string | null;
  created_at?: string;
}

export function dollarsToCents(input: string): number {
  const cleaned = input.replace(/[^0-9.-]/g, '').trim();
  const parsed = Number(cleaned);
  if (!Number.isFinite(parsed)) return 0;
  return Math.round(parsed * 100);
}

export function formatCents(cents: number, currency = 'USD'): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(cents / 100);
}

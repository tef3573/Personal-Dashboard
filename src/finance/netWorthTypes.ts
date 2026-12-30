export interface FinBalanceSnapshot {
  id: string;
  account_id: string;
  snapshot_date: string; // YYYY-MM-DD
  balance_cents: number;
  source: 'manual' | 'import' | 'sync';
}

export interface NetWorthSummary {
  personalAssetsCents: number;
  personalLiabilitiesCents: number;
  personalNetWorthCents: number;
  custodialTotalCents: number;
  combinedTotalCents: number;
}

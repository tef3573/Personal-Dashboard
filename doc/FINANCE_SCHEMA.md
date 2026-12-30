# Financial Headquarters Schema (#106)

All tables live in `public` with `user_id` owner-only RLS policies (`authenticated` only, no `anon` access) and store monetary values as **integer cents** (`*_cents`) and rates as **basis points** (`*_bps`, e.g., `450` = `4.50%`) to avoid floating-point drift.

## Table Map

| Table | Milestone Issues | Purpose |
| --- | --- | --- |
| `fin_connections` | #118 | Metadata for authorized external connections (no raw tokens) |
| `fin_accounts` | #109, #110, #111, #112, #115 | Unified accounts ledger (`ownership` separates `personal` vs `custodial`) |
| `fin_account_terms` | #111, #112 | APR, credit limit, minimum payment, due/close days, loan servicer |
| `fin_balance_snapshots` | #109 | Daily/periodic balance history for net worth charts |
| `fin_categories` | #107, #108 | Income, expense, transfer, and savings categories |
| `fin_transactions` | #107 | Signed ledger (`+` inflow, `-` outflow) with optional `external_id` dedup |
| `fin_budgets` | #108 | Monthly per-category spending limits and rollover flag |
| `fin_savings_goals` | #113 | Target amounts, progress, priority, and optional linked account |
| `fin_holdings` | #114, #115 | Investment positions per account (`shares`, `avg_cost_cents`, `last_price_cents`) |
| `fin_income_plans` | #116 | Internship/projected gross pay, tax rate, and pay schedule |
| `fin_quarterly_reviews` | #117 | Quarterly net worth/cashflow snapshots and reflection notes |

## Key Design Rules
- **No floating-point money:** Store `$12.34` as `1234` (`bigint`).
- **Custodial isolation:** Filter `ownership = 'personal'` for personal net worth vs. `ownership = 'custodial'` for custodial tracking (#115).
- **Idempotent migration:** `20261230030000_finance.sql` uses `if not exists` and `drop policy if exists` so preview replays succeed.

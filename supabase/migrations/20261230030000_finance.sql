-- #106: Financial Headquarters database schema.
-- Idempotent for Supabase Preview. No writes to master_vision_state.
begin;

-- 1. Authorized external connections metadata (#118). Never store raw access tokens here.
create table if not exists public.fin_connections (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id uuid not null default gen_random_uuid(),
  provider text not null check (provider in ('manual', 'csv', 'plaid', 'teller', 'simplefin', 'other')),
  institution_name text not null check (btrim(institution_name) <> ''),
  status text not null default 'active' check (status in ('active', 'needs_reauth', 'disconnected')),
  last_synced_at timestamptz,
  created_at timestamptz not null default now(),
  primary key (user_id, id)
);

-- 2. Unified accounts ledger (#109, #110, #111, #112, #115).
-- Keeping `ownership` separates personal vs. custodial accounts cleanly in net worth rollups.
create table if not exists public.fin_accounts (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id uuid not null default gen_random_uuid(),
  connection_id uuid,
  name text not null check (btrim(name) <> ''),
  institution text,
  account_type text not null check (account_type in (
    'checking', 'savings', 'cash', 'investment', 'retirement', 'custodial',
    'property', 'other_asset', 'credit_card', 'student_loan', 'auto_loan', 'other_liability'
  )),
  is_liability boolean not null default false,
  ownership text not null default 'personal' check (ownership in ('personal', 'custodial', 'joint')),
  currency text not null default 'USD',
  current_balance_cents bigint not null default 0,
  is_active boolean not null default true,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  primary key (user_id, id),
  foreign key (user_id, connection_id) references public.fin_connections(user_id, id) on delete set null
);
create index if not exists fin_accounts_type on public.fin_accounts (user_id, ownership, account_type);

-- 3. Loan & credit card terms (#111, #112).
create table if not exists public.fin_account_terms (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  account_id uuid not null,
  apr_bps integer check (apr_bps is null or (apr_bps >= 0 and apr_bps <= 10000)),
  credit_limit_cents bigint check (credit_limit_cents is null or credit_limit_cents >= 0),
  minimum_payment_cents bigint check (minimum_payment_cents is null or minimum_payment_cents >= 0),
  due_day_of_month smallint check (due_day_of_month is null or (due_day_of_month between 1 and 31)),
  statement_close_day smallint check (statement_close_day is null or (statement_close_day between 1 and 31)),
  loan_servicer text,
  repayment_plan text,
  is_subsidized boolean,
  original_principal_cents bigint check (original_principal_cents is null or original_principal_cents >= 0),
  payoff_target_date date,
  updated_at timestamptz not null default now(),
  primary key (user_id, account_id),
  foreign key (user_id, account_id) references public.fin_accounts(user_id, id) on delete cascade
);

-- 4. Historical balance snapshots for Net Worth trend charts (#109).
create table if not exists public.fin_balance_snapshots (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id uuid not null default gen_random_uuid(),
  account_id uuid not null,
  snapshot_date date not null,
  balance_cents bigint not null,
  source text not null default 'manual' check (source in ('manual', 'import', 'sync')),
  created_at timestamptz not null default now(),
  primary key (user_id, id),
  unique (user_id, account_id, snapshot_date),
  foreign key (user_id, account_id) references public.fin_accounts(user_id, id) on delete cascade
);
create index if not exists fin_snapshots_date on public.fin_balance_snapshots (user_id, snapshot_date);

-- 5. Budget / transaction categories (#107, #108).
create table if not exists public.fin_categories (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id uuid not null default gen_random_uuid(),
  name text not null check (btrim(name) <> ''),
  kind text not null check (kind in ('income', 'expense', 'transfer', 'savings')),
  color text,
  sort_order integer not null default 0,
  primary key (user_id, id),
  unique (user_id, name, kind)
);

-- 6. Income & expense transactions (#107).
create table if not exists public.fin_transactions (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id uuid not null default gen_random_uuid(),
  account_id uuid not null,
  category_id uuid,
  external_id text,
  txn_date date not null,
  amount_cents bigint not null, -- positive = inflow/income, negative = outflow/expense
  merchant text,
  description text,
  txn_type text not null check (txn_type in ('income', 'expense', 'transfer')),
  is_pending boolean not null default false,
  notes text,
  created_at timestamptz not null default now(),
  primary key (user_id, id),
  foreign key (user_id, account_id) references public.fin_accounts(user_id, id) on delete cascade,
  foreign key (user_id, category_id) references public.fin_categories(user_id, id) on delete set null
);
create index if not exists fin_txn_date on public.fin_transactions (user_id, txn_date desc);
create index if not exists fin_txn_account on public.fin_transactions (user_id, account_id, txn_date desc);
create unique index if not exists fin_txn_external on public.fin_transactions (user_id, account_id, external_id)
  where external_id is not null;

-- 7. Monthly budgets (#108).
create table if not exists public.fin_budgets (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id uuid not null default gen_random_uuid(),
  category_id uuid not null,
  budget_month date not null check (extract(day from budget_month) = 1),
  limit_cents bigint not null check (limit_cents >= 0),
  rollover boolean not null default false,
  primary key (user_id, id),
  unique (user_id, category_id, budget_month),
  foreign key (user_id, category_id) references public.fin_categories(user_id, id) on delete cascade
);

-- 8. Savings goals (#113).
create table if not exists public.fin_savings_goals (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id uuid not null default gen_random_uuid(),
  linked_account_id uuid,
  title text not null check (btrim(title) <> ''),
  target_cents bigint not null check (target_cents > 0),
  current_cents bigint not null default 0 check (current_cents >= 0),
  target_date date,
  priority smallint not null default 2 check (priority between 1 and 3),
  status text not null default 'active' check (status in ('active', 'paused', 'completed')),
  created_at timestamptz not null default now(),
  primary key (user_id, id),
  foreign key (user_id, linked_account_id) references public.fin_accounts(user_id, id) on delete set null
);

-- 9. Investment portfolio holdings (#114, #115).
create table if not exists public.fin_holdings (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id uuid not null default gen_random_uuid(),
  account_id uuid not null,
  symbol text not null check (btrim(symbol) <> ''),
  asset_name text,
  asset_class text not null default 'equity' check (asset_class in ('equity', 'etf', 'mutual_fund', 'bond', 'cash', 'crypto', 'other')),
  shares numeric(18, 6) not null check (shares >= 0),
  avg_cost_cents bigint check (avg_cost_cents is null or avg_cost_cents >= 0),
  last_price_cents bigint check (last_price_cents is null or last_price_cents >= 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, id),
  unique (user_id, account_id, symbol),
  foreign key (user_id, account_id) references public.fin_accounts(user_id, id) on delete cascade
);

-- 10. Internship income planning (#116).
create table if not exists public.fin_income_plans (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id uuid not null default gen_random_uuid(),
  label text not null check (btrim(label) <> ''),
  start_date date not null,
  end_date date not null check (end_date >= start_date),
  gross_pay_cents bigint not null check (gross_pay_cents >= 0),
  estimated_tax_rate_bps integer not null default 0 check (estimated_tax_rate_bps between 0 and 6000),
  pay_frequency text not null default 'biweekly' check (pay_frequency in ('weekly', 'biweekly', 'semimonthly', 'monthly', 'lump_sum')),
  notes text,
  created_at timestamptz not null default now(),
  primary key (user_id, id)
);

-- 11. Quarterly financial reviews (#117).
create table if not exists public.fin_quarterly_reviews (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id uuid not null default gen_random_uuid(),
  year smallint not null check (year between 2020 and 2100),
  quarter smallint not null check (quarter between 1 and 4),
  net_worth_cents bigint,
  total_income_cents bigint,
  total_expense_cents bigint,
  savings_rate_bps integer,
  wins text,
  lessons text,
  next_quarter_focus text,
  completed_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (user_id, id),
  unique (user_id, year, quarter)
);

-- Row-Level Security: owner-only across all finance tables.
do $$
declare t text;
begin
  foreach t in array array[
    'fin_connections',
    'fin_accounts',
    'fin_account_terms',
    'fin_balance_snapshots',
    'fin_categories',
    'fin_transactions',
    'fin_budgets',
    'fin_savings_goals',
    'fin_holdings',
    'fin_income_plans',
    'fin_quarterly_reviews'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('drop policy if exists owner_only on public.%I; create policy owner_only on public.%I for all to authenticated
      using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t, t);
  end loop;
end $$;

commit;

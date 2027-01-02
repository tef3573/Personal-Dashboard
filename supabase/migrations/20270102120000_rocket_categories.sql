begin;
-- Optional display labels only. The normal Plaid upsert never replaces them.
alter table public.fin_transactions add column if not exists rocket_category text;
comment on column public.fin_transactions.rocket_category is
  'Matched Rocket Money category key. Local corrections and explicit ledger categories take precedence.';
notify pgrst,'reload schema';
commit;

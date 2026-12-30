-- #56. Apply once. No writes to master_vision_state.
begin;

create table if not exists public.health_sources (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id uuid not null default gen_random_uuid(),
  source_key text not null check (btrim(source_key) <> ''),
  display_name text not null,
  primary key (user_id, id),
  unique (user_id, source_key)
);

create table if not exists public.health_imports (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id uuid not null default gen_random_uuid(),
  channel text not null check (channel in ('apple_xml','healthkit')),
  started_at timestamptz not null default now(),
  finished_at timestamptz check (finished_at >= started_at),
  status text not null default 'running' check (status in ('running','complete','failed')),
  check ((status = 'running') = (finished_at is null)),
  primary key (user_id, id)
);

-- Each event is one point or interval. A batch may include many producers.
create table if not exists public.health_events (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id uuid not null default gen_random_uuid(),
  source_id uuid not null,
  import_id uuid,
  record_key text not null check (btrim(record_key) <> ''),
  kind text not null check (kind in ('quantity','sleep','workout','symptom','appointment','victory')),
  label text not null check (btrim(label) <> ''),
  starts_at timestamptz not null,
  ends_at timestamptz check (ends_at >= starts_at),
  local_day date not null,
  utc_offset_minutes smallint not null check (utc_offset_minutes between -840 and 840),
  check (local_day = ((starts_at at time zone 'UTC') + make_interval(mins => utc_offset_minutes))::date),
  check (kind not in ('sleep','workout') or (ends_at is not null and ends_at > starts_at)),
  raw_value numeric,
  raw_unit text check (btrim(raw_unit) <> ''),
  amount numeric,
  unit text check (btrim(unit) <> ''),
  severity smallint check (severity is null or (kind = 'symptom' and severity between 0 and 10)),
  notes text,
  check ((raw_value is null) = (raw_unit is null)),
  check (raw_value is null or kind = 'quantity'),
  check ((amount is null) = (unit is null)),
  check ((kind = 'quantity') = (amount is not null)),
  check (amount > '-Infinity'::numeric and amount < 'Infinity'::numeric),
  check (raw_value > '-Infinity'::numeric and raw_value < 'Infinity'::numeric),
  primary key (user_id, id),
  unique (user_id, id, kind),
  unique (user_id, source_id, record_key),
  foreign key (user_id, source_id) references public.health_sources,
  foreign key (user_id, import_id) references public.health_imports
);
create index if not exists health_timeline on public.health_events (user_id, kind, local_day, starts_at);
create index if not exists health_by_import on public.health_events (user_id, import_id);

create table if not exists public.health_sets (
  user_id uuid not null default auth.uid(),
  workout_id uuid not null,
  kind text generated always as ('workout'::text) stored,
  position integer not null check (position > 0),
  exercise text not null check (btrim(exercise) <> ''),
  reps integer not null check (reps > 0),
  load_kg numeric check (load_kg >= 0 and load_kg < 'Infinity'::numeric),
  primary key (user_id, workout_id, position),
  foreign key (user_id, workout_id, kind) references public.health_events(user_id,id,kind) on delete cascade
);

create table if not exists public.health_tactic_links (
  user_id uuid not null default auth.uid(),
  workout_id uuid not null,
  kind text generated always as ('workout'::text) stored,
  tactic_id text not null check (btrim(tactic_id) <> ''),
  week_start date not null,
  primary key (user_id, workout_id, tactic_id),
  foreign key (user_id, workout_id, kind) references public.health_events(user_id,id,kind) on delete cascade
);
create index if not exists health_week on public.health_tactic_links (user_id, week_start, tactic_id);

create table if not exists public.health_recipes (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id uuid not null default gen_random_uuid(),
  title text not null check (btrim(title) <> ''),
  ingredients text not null,
  instructions text,
  yield_servings numeric not null check (yield_servings > 0 and yield_servings < 'Infinity'::numeric),
  primary key (user_id, id)
);

create table if not exists public.health_meals (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id uuid not null default gen_random_uuid(),
  recipe_id uuid,
  local_day date not null,
  title text not null check (btrim(title) <> ''),
  servings numeric not null check (servings > 0 and servings < 'Infinity'::numeric),
  eaten_at timestamptz,
  primary key (user_id, id),
  foreign key (user_id, recipe_id) references public.health_recipes
);
create index if not exists health_meal_day on public.health_meals (user_id, local_day);

do $$
declare t text;
begin
  foreach t in array array['health_sources','health_imports','health_events','health_sets',
                           'health_tactic_links','health_recipes','health_meals'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('drop policy if exists owner_only on public.%1$I; create policy owner_only on public.%1$I for all to authenticated
      using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
  end loop;
end $$;
commit;

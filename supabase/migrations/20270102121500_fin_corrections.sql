begin;
create table public.fin_corrections (
  user_id uuid not null default auth.uid(),
  transaction_id uuid not null,
  category text check (category in ('cat-1','cat-2','cat-3','cat-4','cat-5','cat-6','cat-7','cat-8',
    'fees','personal','software','education','entertainment','bills','shopping','other',
    'inflow','investment','savings-transfer','card-payment')),
  revision integer not null default 1 check (revision > 0),
  updated_at timestamptz not null default now(),
  primary key (user_id,transaction_id),
  foreign key (user_id,transaction_id) references public.fin_transactions(user_id,id) on delete cascade
);
alter table public.fin_corrections enable row level security;
revoke all on public.fin_corrections from public,anon,authenticated;
grant select,insert,update on public.fin_corrections to authenticated;
create policy own_corrections on public.fin_corrections for all to authenticated
 using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()));

-- Retain a null category on reset so old browser labels cannot reappear.
-- Compare revisions inside one transaction, including for CSV batches.
create function public.mv_save_corrections(changes jsonb)
returns setof public.fin_corrections language plpgsql security invoker set search_path='' as $$
declare
  change record;
  saved public.fin_corrections;
begin
  for change in select * from jsonb_to_recordset(changes)
    as r(transaction_id uuid, category text, revision integer) order by transaction_id
  loop
    if not exists (
      select 1 from public.fin_transactions t where t.user_id=auth.uid()
        and t.id=change.transaction_id and t.source='plaid'
        and (change.category is null or change.category in ('cat-8','card-payment','savings-transfer')
          or (t.amount_cents>=0 and change.category in ('cat-1','cat-2','inflow'))
          or (t.amount_cents<0 and change.category not in ('cat-1','cat-2','inflow')))
    ) then raise exception 'Invalid correction' using errcode='22023'; end if;
    if change.revision=0 then
      insert into public.fin_corrections(transaction_id,category)
        values(change.transaction_id,change.category)
        on conflict do nothing returning * into saved;
    else
      update public.fin_corrections c set category=change.category,
        updated_at=now(),revision=c.revision+1
      where c.user_id=auth.uid() and c.transaction_id=change.transaction_id
        and c.revision=change.revision returning * into saved;
    end if;
    if not found then raise exception 'Correction changed on another device' using errcode='40001'; end if;
    return next saved;
  end loop;
end $$;
revoke all on function public.mv_save_corrections(jsonb) from public,anon;
grant execute on function public.mv_save_corrections(jsonb) to authenticated;
notify pgrst,'reload schema';
commit;

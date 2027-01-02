begin;
create schema if not exists private;
create table if not exists private.plaid_items (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users on delete cascade,
 connection_id uuid not null, item_id text unique not null,
 access_token text not null, cursor text, created_at timestamptz default now()
);
alter table private.plaid_items enable row level security;
revoke all on private.plaid_items from public,anon,authenticated;
alter table public.fin_accounts add column if not exists external_id text;
alter table public.fin_transactions add column if not exists source text default 'manual';
create unique index if not exists fin_accounts_user_external_uidx
 on public.fin_accounts(user_id,external_id) where external_id is not null;
create unique index if not exists fin_transactions_user_external_uidx
 on public.fin_transactions(user_id,external_id) where external_id is not null;

-- Only the authenticated Edge Function's service client may invoke these RPCs.
create or replace function public.mv_plaid_link(u uuid, bank text, item text, token text)
returns uuid language plpgsql security definer set search_path='' as $$
declare c uuid;
begin
 insert into public.fin_connections(user_id,provider,institution_name)
 values(u,'plaid',coalesce(nullif(trim(bank),''),'Plaid')) returning id into c;
 insert into private.plaid_items(user_id,connection_id,item_id,access_token)
 values(u,c,item,token);
 return c;
end $$;

create or replace function public.mv_plaid_items(u uuid)
returns table(id uuid,access_token text,cursor text)
language sql security definer stable set search_path='' as $$
 select i.id,i.access_token,i.cursor from private.plaid_items i
 join public.fin_connections c on c.id=i.connection_id and c.user_id=i.user_id
 where i.user_id=u and c.provider='plaid' and c.status='active'
$$;

-- Commit a full pagination cycle and its cursor together. A stale sync must retry.
create or replace function public.mv_plaid_apply(u uuid, item uuid, previous text, next_pos text,
 accounts jsonb, changes jsonb, removals jsonb)
returns void language plpgsql security definer set search_path='' as $$
declare c uuid; bank text; a jsonb; t jsonb; aid uuid; cents bigint; liability boolean;
begin
 select i.connection_id,f.institution_name into strict c,bank
 from private.plaid_items i join public.fin_connections f
 on f.user_id=i.user_id and f.id=i.connection_id
 where i.id=item and i.user_id=u and i.cursor is not distinct from previous
 and f.provider='plaid' and f.status='active' for update of i,f;

 for a in select jsonb_array_elements(accounts) loop
  liability := a->>'type' in ('credit','loan');
  cents := round((a#>>'{balances,current}')::numeric*100) * case when liability then -1 else 1 end;
  if cents is null or a->>'account_id' is null or
     coalesce(a#>>'{balances,iso_currency_code}','') <> 'USD' then
    raise exception 'Unsupported balance' using errcode='P1001';
  end if;
  insert into public.fin_accounts as existing(user_id,connection_id,external_id,name,institution,
   account_type,is_liability,current_balance_cents)
  values(u,c,a->>'account_id',a->>'name',bank,
   case when a->>'subtype' in ('checking','savings','cash') then a->>'subtype'
    when a->>'subtype'='student' then 'student_loan'
    when a->>'subtype'='auto' then 'auto_loan'
    when a->>'type'='credit' then 'credit_card'
    when liability then 'other_liability'
    when a->>'type'='investment' then 'investment' else 'other_asset' end,
   liability,cents)
  on conflict(user_id,external_id) where external_id is not null do update
   set current_balance_cents=excluded.current_balance_cents,updated_at=now()
   where existing.connection_id=c returning id into strict aid;
  insert into public.fin_balance_snapshots as s(user_id,account_id,snapshot_date,balance_cents,source)
   values(u,aid,current_date,cents,'sync')
   on conflict(user_id,account_id,snapshot_date) do update set balance_cents=excluded.balance_cents
   where s.source='sync';
 end loop;

 for t in select jsonb_array_elements(changes) loop
  select id into strict aid from public.fin_accounts
   where user_id=u and connection_id=c and external_id=t->>'account_id';
  cents := -round((t->>'amount')::numeric*100);
  if t->>'transaction_id' is null or coalesce(t->>'iso_currency_code','') <> 'USD' then
   raise exception 'Unsupported transaction' using errcode='P1001';
  end if;
  insert into public.fin_transactions as existing(user_id,account_id,external_id,txn_date,merchant,
   description,amount_cents,txn_type,is_pending,source)
  values(u,aid,t->>'transaction_id',(t->>'date')::date,coalesce(t->>'merchant_name',t->>'name'),
   t->>'name',cents,case when cents>=0 then 'income' else 'expense' end,(t->>'pending')::boolean,'plaid')
  on conflict(user_id,external_id) where external_id is not null do update
   set txn_date=excluded.txn_date,merchant=excluded.merchant,description=excluded.description,
   amount_cents=excluded.amount_cents,txn_type=excluded.txn_type,is_pending=excluded.is_pending
   where existing.source='plaid' and existing.account_id=aid;
  if not found then raise exception 'External ID conflict'; end if;
 end loop;

 delete from public.fin_transactions tx using public.fin_accounts ac
 where tx.user_id=u and ac.user_id=u and tx.account_id=ac.id and ac.connection_id=c
 and tx.source='plaid' and tx.external_id in (select jsonb_array_elements_text(removals));
 update private.plaid_items set cursor=next_pos where id=item and user_id=u;
 update public.fin_connections set last_synced_at=now() where id=c and user_id=u;
end $$;

revoke all on function public.mv_plaid_link(uuid,text,text,text), public.mv_plaid_items(uuid),
 public.mv_plaid_apply(uuid,uuid,text,text,jsonb,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.mv_plaid_link(uuid,text,text,text), public.mv_plaid_items(uuid),
 public.mv_plaid_apply(uuid,uuid,text,text,jsonb,jsonb,jsonb) to service_role;
notify pgrst,'reload schema';
commit;

begin;
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;
alter table private.plaid_items
 add column if not exists webhook_ready boolean not null default false,
 add column if not exists due_at timestamptz not null default now(),
 add column if not exists sync_ticket uuid,
 add column if not exists attempt_id uuid,
 add column if not exists lease_until timestamptz;
create index if not exists plaid_items_user_id_idx on private.plaid_items(user_id);
alter table public.fin_connections
 add column if not exists last_background_sync timestamptz,
 add column if not exists background_error text;

create or replace function private.mv_dispatch_plaid() returns void
language plpgsql security invoker set search_path='' as $$
declare job record;
begin
 for job in
  with due as (
   select i.id from private.plaid_items i join public.fin_connections c
    on c.user_id=i.user_id and c.id=i.connection_id
   where c.provider='plaid' and c.status='active' and i.due_at<=now()
    and (i.lease_until is null or i.lease_until<now())
   order by i.due_at limit 10 for update of i skip locked
  )
  update private.plaid_items i set sync_ticket=gen_random_uuid(), attempt_id=gen_random_uuid(),
    lease_until=now()+interval '5 minutes', due_at=now()+interval '5 minutes'
   from due where due.id=i.id returning i.sync_ticket
 loop
  perform net.http_post(
    url:='https://vgfqkphxmvivqnujvhpz.supabase.co/functions/v1/plaid-background',
    headers:=jsonb_build_object('Content-Type','application/json','x-sync-ticket',job.sync_ticket),
    body:='{}'::jsonb,timeout_milliseconds:=120000);
 end loop;
end $$;
revoke all on function private.mv_dispatch_plaid() from public,anon,authenticated;

create or replace function public.mv_plaid_claim(ticket uuid)
returns table(id uuid,user_id uuid,access_token text,cursor text,registered boolean,attempt uuid)
language sql security definer set search_path='' as $$
 update private.plaid_items i set sync_ticket=null
 from public.fin_connections c where c.user_id=i.user_id and c.id=i.connection_id
 and c.provider='plaid' and c.status='active' and i.sync_ticket=ticket and i.lease_until>now()
 returning i.id,i.user_id,i.access_token,i.cursor,i.webhook_ready,i.attempt_id
$$;

create or replace function public.mv_plaid_finish(item uuid,attempt uuid,registered boolean,failure text)
returns void language plpgsql security definer set search_path='' as $$
begin
 with finished as (
  update private.plaid_items i set webhook_ready=registered,
   due_at=case when i.due_at<i.lease_until then i.due_at
     when failure='reauthorize' then now()+interval '12 hours'
     when failure is not null then now()+interval '15 minutes'
     else now()+interval '1 hour' end,
   attempt_id=null,lease_until=null,sync_ticket=null
  where i.id=item and i.attempt_id=attempt and i.sync_ticket is null
  returning i.connection_id,i.user_id
 )
 update public.fin_connections c set
  last_background_sync=case when failure is null then now() else c.last_background_sync end,
  background_error=failure
 from finished f where c.id=f.connection_id and c.user_id=f.user_id;
end $$;

create or replace function public.mv_plaid_notify(external_item text)
returns void language sql security definer set search_path='' as $$
 update private.plaid_items set due_at=now() where item_id=external_item
$$;
revoke all on function public.mv_plaid_claim(uuid),public.mv_plaid_finish(uuid,uuid,boolean,text),
 public.mv_plaid_notify(text) from public,anon,authenticated;
grant execute on function public.mv_plaid_claim(uuid),public.mv_plaid_finish(uuid,uuid,boolean,text),
 public.mv_plaid_notify(text) to service_role;

-- The local dispatcher checks for due work every minute. Idle ticks make no network calls.
select cron.schedule('mv-plaid-background','* * * * *','select private.mv_dispatch_plaid()');
notify pgrst,'reload schema';
commit;

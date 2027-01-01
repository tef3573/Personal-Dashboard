begin;
create index if not exists healthkit_keys on public.health_events(user_id,record_key);
create or replace function public.sync_healthkit(owner_id uuid, samples jsonb, removed uuid[])
returns void language plpgsql security invoker set search_path = '' as $$
declare
  src uuid;
  batch uuid;
  r record;
begin
  if auth.uid() is null or owner_id is distinct from auth.uid() then
    raise exception 'Wrong account';
  end if;
  if jsonb_array_length(samples)>250 or cardinality(removed)>250 then
    raise exception 'Page too large';
  end if;
  insert into public.health_imports(user_id,channel,status,finished_at)
    values(owner_id,'healthkit','complete',now()) returning id into batch;
  for r in select * from jsonb_to_recordset(samples) as x(
    id uuid, producer text, name text, label text, amount numeric, unit text,
    started timestamptz, ended timestamptz, minutes int)
  loop
    insert into public.health_sources(user_id,source_key,display_name)
      values(owner_id,'hk:'||r.producer,r.name)
      on conflict(user_id,source_key) do nothing;
    select id into strict src from public.health_sources
      where user_id=owner_id and source_key='hk:'||r.producer;
    insert into public.health_events(user_id,source_id,import_id,record_key,kind,label,
      starts_at,ends_at,local_day,utc_offset_minutes,amount,unit)
    values(owner_id,src,batch,'hk:'||r.id,'quantity',r.label,r.started,r.ended,
      ((r.started at time zone 'UTC')+make_interval(mins=>r.minutes))::date,r.minutes,r.amount,r.unit)
    on conflict(user_id,source_id,record_key) do nothing;
  end loop;
  delete from public.health_events where user_id=owner_id and kind='quantity'
    and record_key in (select 'hk:'||v::text from unnest(removed) v);
end $$;
revoke all on function public.sync_healthkit(uuid,jsonb,uuid[]) from public,anon;
grant execute on function public.sync_healthkit(uuid,jsonb,uuid[]) to authenticated;
create index if not exists healthkit_latest on public.health_events(user_id,label,starts_at desc);
create or replace function public.healthkit_food(day_key date)
returns table(producer text, kcal numeric, protein numeric, carbs numeric, fat numeric)
language sql stable security invoker set search_path = '' as $$
  select s.display_name,
    sum(e.amount) filter(where e.label='dietary_energy'),
    sum(e.amount) filter(where e.label='dietary_protein'),
    sum(e.amount) filter(where e.label='dietary_carbohydrates'),
    sum(e.amount) filter(where e.label='dietary_fat_total')
  from public.health_events e join public.health_sources s on s.user_id=e.user_id and s.id=e.source_id
  where e.user_id=auth.uid() and e.record_key like 'hk:%' and e.local_day=day_key
    and e.label in ('dietary_energy','dietary_protein','dietary_carbohydrates','dietary_fat_total')
  group by s.id,s.display_name order by s.display_name
$$;
revoke all on function public.healthkit_food(date) from public,anon;
grant execute on function public.healthkit_food(date) to authenticated;
commit;

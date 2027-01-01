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
    started timestamptz, ended timestamptz, minutes int, kind text, duration_seconds numeric, energy_kcal numeric, distance_m numeric)
  loop
    if coalesce(r.kind,'quantity') not in ('quantity','sleep','workout') then
      raise exception 'Unsupported HealthKit type';
    end if;
    insert into public.health_sources(user_id,source_key,display_name)
      values(owner_id,'hk:'||r.producer,r.name)
      on conflict(user_id,source_key) do nothing;
    select id into strict src from public.health_sources
      where user_id=owner_id and source_key='hk:'||r.producer;
    insert into public.health_events(user_id,source_id,import_id,record_key,kind,label,
      starts_at,ends_at,local_day,utc_offset_minutes,amount,unit,duration_seconds,energy_kcal,distance_m)
    values(owner_id,src,batch,'hk:'||r.id,coalesce(r.kind,'quantity'),r.label,r.started,r.ended,
      ((r.started at time zone 'UTC')+make_interval(mins=>r.minutes))::date,r.minutes,r.amount,r.unit,r.duration_seconds,r.energy_kcal,r.distance_m)
    on conflict(user_id,source_id,record_key) do nothing;
  end loop;
  delete from public.health_events where user_id=owner_id and kind in ('quantity','sleep','workout')
    and record_key in (select 'hk:'||v::text from unnest(removed) v);
end $$;
revoke all on function public.sync_healthkit(uuid,jsonb,uuid[]) from public,anon;
grant execute on function public.sync_healthkit(uuid,jsonb,uuid[]) to authenticated;
-- Merge overlapping sleep from multiple devices before summing elapsed time.
create or replace function public.healthkit_sleep_seconds()
returns numeric language sql stable security invoker set search_path = '' as $$
  with merged as (
    select range_agg(tstzrange(greatest(starts_at,now()-interval '24 hours'),least(ends_at,now()),'[)')) as spans
    from public.health_events
    where user_id=auth.uid() and kind='sleep' and record_key like 'hk:%'
      and starts_at < now() and ends_at > now()-interval '24 hours'
      and label in ('asleep_core','asleep_rem','asleep_deep','asleep_unspecified')
  )
  select sum(extract(epoch from upper(span)-lower(span))) from merged,unnest(spans) span
$$;
revoke all on function public.healthkit_sleep_seconds() from public,anon;
grant execute on function public.healthkit_sleep_seconds() to authenticated;
commit;

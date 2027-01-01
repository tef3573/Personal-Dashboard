-- Run after the disposable health.sql fixture.
reset role;
\ir ../migrations/20261229080000_workout_details.sql
\ir ../migrations/20270102000000_healthkit.sql
\ir ../migrations/20270102010000_healthkit_sessions.sql
set role authenticated;
set test.uid = '00000000-0000-0000-0000-000000000001';
do $$
declare
  owner_id uuid := auth.uid();
  samples jsonb := '[{"id":"11111111-1111-1111-1111-111111111111","producer":"demo","name":"Example","label":"dietary_energy","unit":"kcal","amount":123,"started":"2027-01-05T02:00:00Z","ended":"2027-01-05T02:00:00Z","minutes":-300}]';
begin
  perform public.sync_healthkit(owner_id,samples,'{}');
  perform public.sync_healthkit(owner_id,samples,'{}');
  if (select kcal from public.healthkit_food('2027-01-04')) is distinct from 123::numeric then raise exception 'retry/date'; end if;
  perform set_config('test.uid','00000000-0000-0000-0000-000000000002',true);
  if exists(select from public.healthkit_food('2027-01-04')) then raise exception 'leak'; end if;
  begin
    perform public.sync_healthkit(owner_id,samples,'{}');
    raise exception 'spoof';
  exception when others then if sqlerrm <> 'Wrong account' then raise; end if; end;
  perform set_config('test.uid',owner_id::text,true);
  perform public.sync_healthkit(owner_id,'[]','{11111111-1111-1111-1111-111111111111}');
  if exists(select from public.healthkit_food('2027-01-04')) then raise exception 'delete'; end if;
end $$;
do $$
declare
  owner_id uuid := auth.uid();
  base jsonb := jsonb_build_object('producer','watch','name','Test Watch','started',now()-interval '4 hours','ended',now()-interval '2 hours','minutes',0);
  payload jsonb := jsonb_build_array(
    base || jsonb_build_object('id',gen_random_uuid(),'kind','sleep','label','asleep_core'),
    base || jsonb_build_object('id',gen_random_uuid(),'kind','sleep','label','asleep_rem','started',now()-interval '3 hours','ended',now()-interval '1 hour'),
    base || jsonb_build_object('id',gen_random_uuid(),'kind','sleep','label','awake','ended',now()),
    base || jsonb_build_object('id',gen_random_uuid(),'kind','sleep','label','in_bed','started',now()-interval '6 hours'),
    base || jsonb_build_object('id',gen_random_uuid(),'kind','workout','label','Running','duration_seconds',3600,'distance_m',5000,'energy_kcal',300),
    base || jsonb_build_object('id',gen_random_uuid(),'kind','quantity','label','hrv_sdnn','amount',45,'unit','ms'));
begin
  perform public.sync_healthkit(owner_id,payload,'{}');
  perform public.sync_healthkit(owner_id,payload,'{}');
  if public.healthkit_sleep_seconds() is distinct from 10800::numeric then raise exception 'incorrect sleep'; end if;
  if (select count(*) from public.health_events where record_key like 'hk:%')<>6 then raise exception 'duplicate'; end if;
  if not exists(select from public.health_events where kind='workout' and distance_m=5000 and duration_seconds=3600 and energy_kcal=300) then raise exception 'missing session'; end if;
  perform set_config('test.uid','00000000-0000-0000-0000-000000000002',true);
  if public.healthkit_sleep_seconds() is not null then raise exception 'leaked sleep'; end if;
  perform set_config('test.uid',owner_id::text,true);
  perform public.sync_healthkit(owner_id,'[]',array(select (value->>'id')::uuid from jsonb_array_elements(payload)));
  if exists(select from public.health_events where record_key like 'hk:%') then raise exception 'delete failed'; end if;
end $$;

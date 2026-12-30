-- Disposable PostgreSQL database only. Run before the migration in a blank DB.
create role anon;
create role authenticated;
create schema auth;
create table auth.users (id uuid primary key);
create function auth.uid() returns uuid language sql stable as
  $$ select current_setting('test.uid', true)::uuid $$;
grant usage on schema auth to authenticated;
insert into auth.users values ('00000000-0000-0000-0000-000000000001'),('00000000-0000-0000-0000-000000000002');
\ir ../migrations/20261229070000_health.sql
set role authenticated;
set test.uid = '00000000-0000-0000-0000-000000000001';
do $$
declare
  s uuid; w uuid; b uuid; r uuid; q uuid; t text;
begin
  insert into public.health_sources(source_key,display_name) values ('demo','Test') returning id into s;
  insert into public.health_imports(channel) values ('apple_xml') returning id into b;
  insert into public.health_events(source_id,import_id,record_key,kind,label,starts_at,ends_at,local_day,utc_offset_minutes)
    values (s,b,'a','workout','strength','2027-01-05 01:00Z','2027-01-05 02:00Z','2027-01-04',-300) returning id into w;
  insert into public.health_sets(workout_id,position,exercise,reps) values (w,1,'squat',5);
  insert into public.health_tactic_links(workout_id,tactic_id,week_start) values (w,'demo','2027-01-04');
  insert into public.health_recipes(title,ingredients,yield_servings) values ('test','oats',2) returning id into r;
  insert into public.health_meals(recipe_id,title,local_day,servings) values (r,'breakfast','2027-01-04',1);
  insert into public.health_events(source_id,record_key,kind,label,starts_at,local_day,utc_offset_minutes,amount,unit)
    values (s,'b','quantity','steps','2027-01-04 00:00Z','2027-01-04',0,100,'count') returning id into q;
  begin
    update public.health_events set record_key='a' where id=q;
    raise exception 'duplicate accepted';
  exception when unique_violation then null; end;
  begin
    update public.health_events set unit=null where id=q;
    raise exception 'missing unit accepted';
  exception when check_violation then null; end;
  begin
    update public.health_events set ends_at=starts_at where id=w;
    raise exception 'empty workout accepted';
  exception when check_violation then null; end;
  begin
    update public.health_sets set workout_id=q;
    raise exception 'invalid workout accepted';
  exception when foreign_key_violation then null; end;
  perform set_config('test.uid','00000000-0000-0000-0000-000000000002',true);
  foreach t in array array['health_sources','health_imports','health_events','health_sets','health_tactic_links','health_recipes','health_meals'] loop
    if has_table_privilege('anon','public.'||t,'SELECT,INSERT,UPDATE,DELETE') then raise exception 'anonymous access %',t; end if;
    declare n integer;
    begin
      execute format('select count(*) from public.%I',t) into n;
      if n <> 0 then raise exception 'leak %',t; end if;
    end;
  end loop;
  begin
    insert into public.health_sets(workout_id,position,exercise,reps) values (w,2,'test',1);
    raise exception 'foreign owner link accepted';
  exception when foreign_key_violation then null; end;
  begin
    insert into public.health_sources(user_id,source_key,display_name)
      values ('00000000-0000-0000-0000-000000000001','fake','fake');
    raise exception 'forged owner accepted';
  exception when insufficient_privilege then null; end;
  delete from public.health_events;
  if found then raise exception 'foreign delete'; end if;
  perform set_config('test.uid','00000000-0000-0000-0000-000000000001',true);
  delete from public.health_events where id=w;
  if not found or exists(select from public.health_sets) or exists(select from public.health_tactic_links)
    then raise exception 'workout cleanup failed'; end if;
end $$;

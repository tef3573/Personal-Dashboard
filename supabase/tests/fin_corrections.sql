begin;
insert into auth.users(id) values ('b1230000-0000-4000-8000-000000000001'),('b1230000-0000-4000-8000-000000000002');
insert into public.fin_accounts(user_id,id,name,account_type)
values ('b1230000-0000-4000-8000-000000000001','b1230000-0000-4000-8000-000000000003','fixture','checking');
insert into public.fin_transactions(user_id,id,account_id,txn_date,amount_cents,txn_type,source)
values ('b1230000-0000-4000-8000-000000000001','b1230000-0000-4000-8000-000000000004',
'b1230000-0000-4000-8000-000000000003',current_date,-1250,'expense','plaid');
set local role authenticated;
set local request.jwt.claim.sub='b1230000-0000-4000-8000-000000000001';
do $$
begin
 perform public.mv_save_corrections('[{"transaction_id":"b1230000-0000-4000-8000-000000000004","category":"investment","revision":0}]');
end $$;
reset role;
update public.fin_transactions set merchant='Refreshed' where id='b1230000-0000-4000-8000-000000000004';
set local role authenticated;
set local request.jwt.claim.sub='b1230000-0000-4000-8000-000000000002';
do $$
begin
 if exists(select from public.fin_corrections) then raise exception 'cross-user read'; end if;
 begin
  perform public.mv_save_corrections('[{"transaction_id":"b1230000-0000-4000-8000-000000000004","category":"other","revision":1}]');
  raise exception 'cross-user write';
 exception when invalid_parameter_value then null; end;
end $$;
set local request.jwt.claim.sub='b1230000-0000-4000-8000-000000000001';
do $$
begin
 if not exists(select from public.fin_corrections where category='investment') then raise exception 'missing correction'; end if;
 begin
  perform public.mv_save_corrections('[{"transaction_id":"b1230000-0000-4000-8000-000000000004","category":"other","revision":0}]');
  raise exception 'stale edit';
 exception when serialization_failure then null; end;
 perform public.mv_save_corrections('[{"transaction_id":"b1230000-0000-4000-8000-000000000004","category":null,"revision":1}]');
 if not exists(select from public.fin_corrections where category is null and revision=2) then raise exception 'reset failed'; end if;
end $$;
select 'passed' as correction_tests;
rollback;

begin;
insert into auth.users(id) values ('201aa427-115a-4a09-b52c-0669709dd3cf');
set local role service_role;
do $$
declare u uuid := '201aa427-115a-4a09-b52c-0669709dd3cf'; i uuid;
a jsonb := '[{"account_id":"demo","type":"credit","name":"Test","balances":{"current":12.34,"iso_currency_code":"USD"}}]';
t jsonb := '[{"account_id":"demo","transaction_id":"one","amount":2.31,"date":"2026-12-01","pending":true,"iso_currency_code":"USD"}]';
begin
perform public.mv_plaid_link(u,'Test','demo-'||u,'fake');
select id into strict i from public.mv_plaid_items(u);
perform public.mv_plaid_apply(u,i,null,'1',a,t,'[]');
perform public.mv_plaid_apply(u,i,'1','2',a,replace(t::text,'2.31','4.52')::jsonb,'[]');
begin
 perform public.mv_plaid_apply(u,i,'1','3',a,t,'[]');
 raise exception 'stale sync accepted';
exception when no_data_found then null; end;
end $$;
reset role;
do $$ declare u uuid := '201aa427-115a-4a09-b52c-0669709dd3cf';
begin
if (select count(*) from public.fin_balance_snapshots where user_id=u and balance_cents=-1234)<>1
or (select count(*) from public.fin_transactions where user_id=u and amount_cents=-452)<>1
or has_function_privilege('authenticated','public.mv_plaid_items(uuid)','execute')
then raise exception 'test failed'; end if;
perform public.mv_plaid_apply(u,(select id from public.mv_plaid_items(u)),'2','3','[]','[]','["one"]');
if exists(select from public.fin_transactions where user_id=u) then raise exception 'removal failed'; end if;
end $$;
select 'passed' as plaid_test;
rollback;

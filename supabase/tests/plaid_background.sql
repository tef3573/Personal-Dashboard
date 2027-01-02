begin;
-- Synthetic data only. No HTTP requests are made by this test.
do $$
declare u uuid:=gen_random_uuid(); i uuid; t uuid:=gen_random_uuid(); a uuid:=gen_random_uuid();
begin
 if has_function_privilege('authenticated','public.mv_plaid_claim(uuid)','execute')
 or has_function_privilege('anon','public.mv_plaid_notify(text)','execute')
 then raise exception 'Unexpected public worker access'; end if;
 insert into auth.users(id) values(u);
 perform public.mv_plaid_link(u,'Synthetic A','a'||u,'fake');
 perform public.mv_plaid_link(u,'Synthetic B','b'||u,'fake');
 update private.plaid_items set due_at=now()+interval '1 hour' where user_id=u;
 perform public.mv_plaid_notify('a'||u);
 select id into strict i from private.plaid_items where user_id=u and due_at<=now() and item_id='a'||u;
 if exists(select from private.plaid_items where user_id=u and id<>i and due_at<=now())
 then raise exception 'Wrong bank queued'; end if;
 update private.plaid_items set attempt_id=a,sync_ticket=t,lease_until=now()+interval '5 minutes',
 due_at=now()+interval '5 minutes' where id=i;
 if (select count(*) from public.mv_plaid_claim(t))<>1 then raise exception 'Claim failed'; end if;
 if exists(select from public.mv_plaid_claim(t)) then raise exception 'Replay'; end if;
 perform public.mv_plaid_notify('a'||u);
 perform public.mv_plaid_finish(i,a,true,null);
 if not exists(select from private.plaid_items where id=i and due_at<=now() and lease_until is null)
 then raise exception 'Lost notification during sync'; end if;
end $$;
select 'passed' as worker_test;
rollback;

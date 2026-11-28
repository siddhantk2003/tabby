begin;
select plan(16);

-- O owner, P payer, A and B members.
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000a7', 'o7@test.dev', '{"full_name":"O"}'),
  ('00000000-0000-0000-0000-0000000000b7', 'p7@test.dev', '{"full_name":"P"}'),
  ('00000000-0000-0000-0000-0000000000c7', 'a7@test.dev', '{"full_name":"A"}'),
  ('00000000-0000-0000-0000-0000000000d7', 'b7@test.dev', '{"full_name":"B"}');

create function pg_temp.act_as(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;
create function pg_temp.net(uid uuid) returns bigint language sql as $$
  select net_paise from public.group_balances where user_id = uid;
$$;
create function pg_temp.paid_count() returns int language sql as $$
  select count(*)::int from public.settlements where expense_id is not null and deleted_at is null;
$$;
create temp table ids (k text primary key, v uuid);
grant all on ids to authenticated;
set local role authenticated;

select pg_temp.act_as('00000000-0000-0000-0000-0000000000a7');
insert into ids values ('g', public.create_group('Trip', '🎒'));
create temp table code as select invite_code from public.groups where id = (select v from ids where k='g');
select pg_temp.act_as('00000000-0000-0000-0000-0000000000b7'); select public.join_group((select invite_code from code));
select pg_temp.act_as('00000000-0000-0000-0000-0000000000c7'); select public.join_group((select invite_code from code));
select pg_temp.act_as('00000000-0000-0000-0000-0000000000d7'); select public.join_group((select invite_code from code));

-- P pays 900 split P/A/B 300 each.
select pg_temp.act_as('00000000-0000-0000-0000-0000000000b7');
insert into ids values ('e', public.add_expense((select v from ids where k='g'), 'Dinner', 900,
  '00000000-0000-0000-0000-0000000000b7', 'equal',
  '[{"user_id":"00000000-0000-0000-0000-0000000000b7","share_paise":300},
    {"user_id":"00000000-0000-0000-0000-0000000000c7","share_paise":300},
    {"user_id":"00000000-0000-0000-0000-0000000000d7","share_paise":300}]'));

-- A marks their own share paid -> real payment, balances move.
select pg_temp.act_as('00000000-0000-0000-0000-0000000000c7');
select lives_ok($$ select public.set_share_paid((select v from ids where k='e'), '00000000-0000-0000-0000-0000000000c7', true) $$, 'A marks own share');
select is(pg_temp.net('00000000-0000-0000-0000-0000000000c7'), 0::bigint, 'A now even');
select is(pg_temp.net('00000000-0000-0000-0000-0000000000b7'), 300::bigint, 'P owed only B''s 300');
select lives_ok($$ select public.set_share_paid((select v from ids where k='e'), '00000000-0000-0000-0000-0000000000c7', true) $$, 'marking twice is a no-op');
select is(pg_temp.paid_count(), 1, 'still one linked payment');

-- A can't mark B's share; the payer's own share can't be marked.
select throws_ok($$ select public.set_share_paid((select v from ids where k='e'), '00000000-0000-0000-0000-0000000000d7', true) $$, '42501', null, 'A cannot mark B');
select pg_temp.act_as('00000000-0000-0000-0000-0000000000b7');
select throws_ok($$ select public.set_share_paid((select v from ids where k='e'), '00000000-0000-0000-0000-0000000000b7', true) $$, '22023', null, 'payer share is implicit');

-- Nobody else can mark B's share paid: not the payer, not the owner. B must do it.
select throws_ok($$ select public.set_share_paid((select v from ids where k='e'), '00000000-0000-0000-0000-0000000000d7', true) $$, '42501', null, 'payer cannot mark B paid');
select pg_temp.act_as('00000000-0000-0000-0000-0000000000a7');
select throws_ok($$ select public.set_share_paid((select v from ids where k='e'), '00000000-0000-0000-0000-0000000000d7', true) $$, '42501', null, 'owner cannot mark B paid');
select pg_temp.act_as('00000000-0000-0000-0000-0000000000d7');
select public.set_share_paid((select v from ids where k='e'), '00000000-0000-0000-0000-0000000000d7', true);
select is((select count(*)::int from public.group_balances where net_paise <> 0), 0, 'everyone even');
-- The payer says they never got it: they can undo B's payment.
select pg_temp.act_as('00000000-0000-0000-0000-0000000000b7');
select lives_ok($$ select public.set_share_paid((select v from ids where k='e'), '00000000-0000-0000-0000-0000000000d7', false) $$, 'payer rejects B''s payment');
select is(pg_temp.net('00000000-0000-0000-0000-0000000000d7'), -300::bigint, 'B owes again');

-- Editing a share unlinks the stale payment but keeps the money.
select pg_temp.act_as('00000000-0000-0000-0000-0000000000b7');
select public.update_expense((select v from ids where k='e'), 'Dinner', 1200,
  '00000000-0000-0000-0000-0000000000b7', 'equal',
  '[{"user_id":"00000000-0000-0000-0000-0000000000b7","share_paise":400},
    {"user_id":"00000000-0000-0000-0000-0000000000c7","share_paise":400},
    {"user_id":"00000000-0000-0000-0000-0000000000d7","share_paise":400}]', 'food', null, null);
select is(pg_temp.paid_count(), 0, 'A''s share no longer marked paid after amount change');
select is(pg_temp.net('00000000-0000-0000-0000-0000000000c7'), -100::bigint, 'A''s earlier 300 still counts (owes 100)');
select is((select count(*)::int from public.settlements where deleted_at is null), 1, 'payment kept as ordinary payment');
select is((select sum(net_paise) from public.group_balances), 0::numeric, 'still zero-sum');

select * from finish();
rollback;

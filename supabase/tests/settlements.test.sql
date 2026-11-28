begin;
select plan(13);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000a3', 'a3@test.dev', '{"full_name":"A"}'),
  ('00000000-0000-0000-0000-0000000000b3', 'b3@test.dev', '{"full_name":"B"}'),
  ('00000000-0000-0000-0000-0000000000c3', 'c3@test.dev', '{"full_name":"C"}');

create function pg_temp.act_as(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;
create temp table ids (k text primary key, v uuid);
grant all on ids to authenticated;
set local role authenticated;

select pg_temp.act_as('00000000-0000-0000-0000-0000000000a3');
insert into ids values ('g', public.create_group('Trip', '🎒'));
create temp table code as select invite_code from public.groups where id = (select v from ids where k='g');
select pg_temp.act_as('00000000-0000-0000-0000-0000000000b3');
select public.join_group((select invite_code from code));
select pg_temp.act_as('00000000-0000-0000-0000-0000000000c3');
select public.join_group((select invite_code from code));

-- A pays 300 for A+B. B owes A 150.
select pg_temp.act_as('00000000-0000-0000-0000-0000000000a3');
select public.add_expense((select v from ids where k='g'), 'Dinner', 30000,
  '00000000-0000-0000-0000-0000000000a3', 'equal',
  '[{"user_id":"00000000-0000-0000-0000-0000000000a3","share_paise":15000},
    {"user_id":"00000000-0000-0000-0000-0000000000b3","share_paise":15000}]');

-- C (not a party) can't record B -> A.
select pg_temp.act_as('00000000-0000-0000-0000-0000000000c3');
select throws_ok($$ select public.record_settlement((select v from ids where k='g'),
  '00000000-0000-0000-0000-0000000000b3', '00000000-0000-0000-0000-0000000000a3', 15000) $$,
  '42501', null, 'third party cannot record');

-- B records paying A partially, then the rest.
select pg_temp.act_as('00000000-0000-0000-0000-0000000000b3');
select throws_ok($$ select public.record_settlement((select v from ids where k='g'),
  '00000000-0000-0000-0000-0000000000b3', '00000000-0000-0000-0000-0000000000b3', 100) $$,
  '22023', null, 'cannot pay yourself');
insert into ids values ('s1', public.record_settlement((select v from ids where k='g'),
  '00000000-0000-0000-0000-0000000000b3', '00000000-0000-0000-0000-0000000000a3', 10000, 'GPay'));
select is((select net_paise from public.group_balances where user_id = '00000000-0000-0000-0000-0000000000b3'), -5000::bigint, 'B owes 50 after partial');
select is((select net_paise from public.group_balances where user_id = '00000000-0000-0000-0000-0000000000a3'), 5000::bigint, 'A owed 50 after partial');
select public.record_settlement((select v from ids where k='g'),
  '00000000-0000-0000-0000-0000000000b3', '00000000-0000-0000-0000-0000000000a3', 5000);
select is((select count(*)::int from public.group_balances where net_paise <> 0), 0, 'everyone settled');
select is((select sum(net_paise) from public.group_balances), 0::numeric, 'still zero-sum');

-- Undo the first payment -> B owes 100 again, and can't leave.
select public.set_settlement_deleted((select v from ids where k='s1'), true);
select is((select net_paise from public.group_balances where user_id = '00000000-0000-0000-0000-0000000000b3'), -10000::bigint, 'undo restores debt');
select throws_ok($$ select public.leave_group((select v from ids where k='g')) $$, 'P0001', null, 'cannot leave while owing');

-- C can't undo someone else's payment.
select pg_temp.act_as('00000000-0000-0000-0000-0000000000c3');
select throws_ok($$ select public.set_settlement_deleted((select v from ids where k='s1'), false) $$, 'P0002', null, 'third party cannot undo');

-- Activity log captured everything, and members can read it.
select is((select count(*)::int from public.activity where kind = 'member_joined'), 3, '3 joins logged');
select is((select count(*)::int from public.activity where kind = 'expense_added'), 1, 'expense logged');
select is((select count(*)::int from public.activity where kind = 'settlement_added'), 2, 'payments logged');
select throws_ok($$ insert into public.activity (group_id, kind) values ((select v from ids where k='g'), 'member_left') $$,
  '42501', null, 'activity cannot be forged');

select * from finish();
rollback;

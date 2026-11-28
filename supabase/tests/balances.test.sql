begin;
select plan(11);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000a2', 'a2@test.dev', '{"full_name":"A"}'),
  ('00000000-0000-0000-0000-0000000000b2', 'b2@test.dev', '{"full_name":"B"}'),
  ('00000000-0000-0000-0000-0000000000c2', 'c2@test.dev', '{"full_name":"C"}');

create function pg_temp.act_as(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;
create temp table ids (k text primary key, v uuid);
grant all on ids to authenticated;
set local role authenticated;

-- A owns a group; B and C join.
select pg_temp.act_as('00000000-0000-0000-0000-0000000000a2');
insert into ids values ('g', public.create_group('Trip', '🎒'));
create temp table code as select invite_code from public.groups where id = (select v from ids where k='g');
select pg_temp.act_as('00000000-0000-0000-0000-0000000000b2');
select public.join_group((select invite_code from code));
select pg_temp.act_as('00000000-0000-0000-0000-0000000000c2');
select public.join_group((select invite_code from code));

-- A pays ₹300 split equally between A and B (C not involved).
select pg_temp.act_as('00000000-0000-0000-0000-0000000000a2');
insert into ids values ('e', public.add_expense((select v from ids where k='g'), 'Dinner', 30000,
  '00000000-0000-0000-0000-0000000000a2', 'equal',
  '[{"user_id":"00000000-0000-0000-0000-0000000000a2","share_paise":15000},
    {"user_id":"00000000-0000-0000-0000-0000000000b2","share_paise":15000}]'));

select is((select net_paise from public.group_balances where user_id = '00000000-0000-0000-0000-0000000000a2'), 15000::bigint, 'A is owed 150');
select is((select net_paise from public.group_balances where user_id = '00000000-0000-0000-0000-0000000000b2'), -15000::bigint, 'B owes 150');
select is((select net_paise from public.group_balances where user_id = '00000000-0000-0000-0000-0000000000c2'), 0::bigint, 'C is even');
select is((select sum(net_paise) from public.group_balances where group_id = (select v from ids where k='g')), 0::numeric, 'group nets sum to zero');
select results_eq('select owed_to_me, i_owe, net from public.my_balance_summary()',
  $$ values (15000::bigint, 0::bigint, 15000::bigint) $$, 'A summary');

-- Deleted expenses don't count.
select public.set_expense_deleted((select v from ids where k='e'), true);
select is((select net_paise from public.group_balances where user_id = '00000000-0000-0000-0000-0000000000a2'), 0::bigint, 'deleted expense ignored');
select public.set_expense_deleted((select v from ids where k='e'), false);

-- B can't leave while owing; C (even) can.
select pg_temp.act_as('00000000-0000-0000-0000-0000000000b2');
select results_eq('select owed_to_me, i_owe, net from public.my_balance_summary()',
  $$ values (0::bigint, 15000::bigint, -15000::bigint) $$, 'B summary');
select throws_ok($$ select public.leave_group((select v from ids where k='g')) $$, 'P0001', 'settle up before leaving', 'B blocked');
select pg_temp.act_as('00000000-0000-0000-0000-0000000000c2');
select lives_ok($$ select public.leave_group((select v from ids where k='g')) $$, 'C leaves');
select is((select count(*)::int from public.groups), 0, 'C no longer sees the group');

-- Owner leaving hands ownership on: delete the expense so A is even, then A leaves.
select pg_temp.act_as('00000000-0000-0000-0000-0000000000a2');
select public.set_expense_deleted((select v from ids where k='e'), true);
select public.leave_group((select v from ids where k='g'));
select pg_temp.act_as('00000000-0000-0000-0000-0000000000b2');
select is((select role from public.group_members where user_id = auth.uid()), 'owner', 'B became owner');

select * from finish();
rollback;

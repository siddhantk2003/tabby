begin;
select plan(14);

-- K paid two expenses N is in; R paid one.
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000a8', 'k8@test.dev', '{"full_name":"K"}'),
  ('00000000-0000-0000-0000-0000000000b8', 'n8@test.dev', '{"full_name":"N"}'),
  ('00000000-0000-0000-0000-0000000000c8', 'r8@test.dev', '{"full_name":"R"}');

create function pg_temp.act_as(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;
create temp table ids (k text primary key, v uuid);
grant all on ids to authenticated;
set local role authenticated;

select pg_temp.act_as('00000000-0000-0000-0000-0000000000a8');
insert into ids values ('g', public.create_group('Trip', '🎒'));
create temp table code as select invite_code from public.groups where id = (select v from ids where k='g');
select pg_temp.act_as('00000000-0000-0000-0000-0000000000b8'); select public.join_group((select invite_code from code));
select pg_temp.act_as('00000000-0000-0000-0000-0000000000c8'); select public.join_group((select invite_code from code));

select pg_temp.act_as('00000000-0000-0000-0000-0000000000a8');
insert into ids values ('e1', public.add_expense((select v from ids where k='g'), 'Old dinner', 600,
  '00000000-0000-0000-0000-0000000000a8', 'equal',
  '[{"user_id":"00000000-0000-0000-0000-0000000000a8","share_paise":300},
    {"user_id":"00000000-0000-0000-0000-0000000000b8","share_paise":300}]', 'food', current_date - 2));
insert into ids values ('e2', public.add_expense((select v from ids where k='g'), 'New lunch', 400,
  '00000000-0000-0000-0000-0000000000a8', 'equal',
  '[{"user_id":"00000000-0000-0000-0000-0000000000a8","share_paise":200},
    {"user_id":"00000000-0000-0000-0000-0000000000b8","share_paise":200}]', 'food', current_date - 1));
select pg_temp.act_as('00000000-0000-0000-0000-0000000000c8');
insert into ids values ('e3', public.add_expense((select v from ids where k='g'), 'Cab', 200,
  '00000000-0000-0000-0000-0000000000c8', 'equal',
  '[{"user_id":"00000000-0000-0000-0000-0000000000c8","share_paise":100},
    {"user_id":"00000000-0000-0000-0000-0000000000b8","share_paise":100}]', 'travel', current_date - 3));

-- Only the payer can record. The receiver (K) and a third party (R) can't.
select pg_temp.act_as('00000000-0000-0000-0000-0000000000a8');
select throws_ok($$ select public.record_settlement((select v from ids where k='g'),
  '00000000-0000-0000-0000-0000000000b8', '00000000-0000-0000-0000-0000000000a8', 300) $$, '42501', null, 'receiver cannot record');

-- N pays K 400 in one lump: covers the older 300 share, not the 200 one after it.
select pg_temp.act_as('00000000-0000-0000-0000-0000000000b8');
insert into ids values ('s', public.record_settlement((select v from ids where k='g'),
  '00000000-0000-0000-0000-0000000000b8', '00000000-0000-0000-0000-0000000000a8', 400));
select is(public.share_is_paid((select v from ids where k='e1'), '00000000-0000-0000-0000-0000000000b8'), true, 'oldest share ticked');
select is(public.share_is_paid((select v from ids where k='e2'), '00000000-0000-0000-0000-0000000000b8'), false, 'next share not covered');
select is(public.share_is_paid((select v from ids where k='e3'), '00000000-0000-0000-0000-0000000000b8'), false, 'R''s expense untouched (money went to K)');
select is((select count(*)::int from public.activity where kind = 'settlement_added'), 1, 'one activity entry for the lump');
select is((select net_paise from public.group_balances where user_id = '00000000-0000-0000-0000-0000000000b8'), -200::bigint, 'N owes 100 to K + 100 to R');

-- Per-share then can't double-pay the ticked one (no-op), but can pay the other.
select lives_ok($$ select public.set_share_paid((select v from ids where k='e1'), '00000000-0000-0000-0000-0000000000b8', true) $$, 'marking ticked share is a no-op');
select is((select count(*)::int from public.settlements where deleted_at is null), 1, 'no duplicate payment');

-- Confirm: only the receiver.
select throws_ok($$ select public.confirm_settlement((select v from ids where k='s')) $$, '42501', null, 'payer cannot confirm own payment');
select pg_temp.act_as('00000000-0000-0000-0000-0000000000a8');
select lives_ok($$ select public.confirm_settlement((select v from ids where k='s')) $$, 'receiver confirms');
select isnt((select confirmed_at from public.settlements where id = (select v from ids where k='s')), null, 'confirmed');

-- Receiver rejects (undo): the tick disappears with it.
select public.set_settlement_deleted((select v from ids where k='s'), true);
select is(public.share_is_paid((select v from ids where k='e1'), '00000000-0000-0000-0000-0000000000b8'), false, 'undo removes tick');

-- Editing an expense makes its allocation stale.
select pg_temp.act_as('00000000-0000-0000-0000-0000000000b8');
insert into ids values ('s2', public.record_settlement((select v from ids where k='g'),
  '00000000-0000-0000-0000-0000000000b8', '00000000-0000-0000-0000-0000000000a8', 300));
select pg_temp.act_as('00000000-0000-0000-0000-0000000000a8');
select public.update_expense((select v from ids where k='e1'), 'Old dinner', 800,
  '00000000-0000-0000-0000-0000000000a8', 'equal',
  '[{"user_id":"00000000-0000-0000-0000-0000000000a8","share_paise":400},
    {"user_id":"00000000-0000-0000-0000-0000000000b8","share_paise":400}]', 'food', null, null);
select is(public.share_is_paid((select v from ids where k='e1'), '00000000-0000-0000-0000-0000000000b8'), false, 'edited share no longer ticked');
select is((select sum(net_paise) from public.group_balances), 0::numeric, 'still zero-sum');

select * from finish();
rollback;

begin;
select plan(14);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000a1', 'a@test.dev', '{"full_name":"A"}'),
  ('00000000-0000-0000-0000-0000000000b1', 'b@test.dev', '{"full_name":"B"}'),
  ('00000000-0000-0000-0000-0000000000e1', 'e@test.dev', '{"full_name":"E"}');

create function pg_temp.act_as(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;
create temp table ids (k text primary key, v uuid);
grant all on ids to authenticated;

set local role authenticated;

-- A creates a group, B joins.
select pg_temp.act_as('00000000-0000-0000-0000-0000000000a1');
insert into ids values ('g', public.create_group('Trip', '🎒'));
create temp table code as select invite_code from public.groups where id = (select v from ids where k = 'g');
select pg_temp.act_as('00000000-0000-0000-0000-0000000000b1');
select public.join_group((select invite_code from code));

-- B adds ₹100 paid by A, split equally (5001 + 4999 deliberately uneven but sums right).
select lives_ok($$
  insert into ids values ('e', public.add_expense(
    (select v from ids where k='g'), 'Dinner', 10000, '00000000-0000-0000-0000-0000000000a1', 'equal',
    '[{"user_id":"00000000-0000-0000-0000-0000000000a1","share_paise":5000},
      {"user_id":"00000000-0000-0000-0000-0000000000b1","share_paise":5000}]', 'food'))
$$, 'member adds expense');
select is((select count(*)::int from public.expense_splits where expense_id = (select v from ids where k='e')), 2, 'two splits written');
select is((select created_by from public.expenses where id = (select v from ids where k='e')),
  '00000000-0000-0000-0000-0000000000b1'::uuid, 'created_by is the caller');

-- Invariants enforced by the DB.
select throws_ok($$ select public.add_expense((select v from ids where k='g'), 'x', 10000,
  '00000000-0000-0000-0000-0000000000a1', 'equal',
  '[{"user_id":"00000000-0000-0000-0000-0000000000a1","share_paise":9999}]') $$,
  '22023', null, 'splits must sum to amount');
select throws_ok($$ select public.add_expense((select v from ids where k='g'), 'x', 100,
  '00000000-0000-0000-0000-0000000000a1', 'equal',
  '[{"user_id":"00000000-0000-0000-0000-0000000000e1","share_paise":100}]') $$,
  '22023', null, 'outsider cannot be in a split');
select throws_ok($$ select public.add_expense((select v from ids where k='g'), 'x', 100,
  '00000000-0000-0000-0000-0000000000e1', 'equal',
  '[{"user_id":"00000000-0000-0000-0000-0000000000a1","share_paise":100}]') $$,
  '22023', null, 'outsider cannot be the payer');
select throws_ok($$ select public.add_expense((select v from ids where k='g'), 'x', 100,
  '00000000-0000-0000-0000-0000000000a1', 'equal',
  '[{"user_id":"00000000-0000-0000-0000-0000000000a1","share_paise":50},
    {"user_id":"00000000-0000-0000-0000-0000000000a1","share_paise":50}]') $$,
  '22023', null, 'duplicate person rejected');
select throws_ok($$ select public.add_expense((select v from ids where k='g'), 'x', 100,
  '00000000-0000-0000-0000-0000000000a1', 'equal',
  '[{"user_id":"00000000-0000-0000-0000-0000000000a1","share_paise":-50},
    {"user_id":"00000000-0000-0000-0000-0000000000b1","share_paise":150}]') $$,
  '23514', null, 'negative share rejected');
select throws_ok($$ insert into public.expenses (group_id, title, amount_paise, paid_by, split_type, created_by)
  values ((select v from ids where k='g'), 'x', 1, auth.uid(), 'equal', auth.uid()) $$,
  '42501', null, 'direct insert denied');

-- Update replaces splits atomically (A paid, so A may edit).
select pg_temp.act_as('00000000-0000-0000-0000-0000000000a1');
select lives_ok($$ select public.update_expense((select v from ids where k='e'), 'Dinner', 30000,
  '00000000-0000-0000-0000-0000000000a1', 'shares',
  '[{"user_id":"00000000-0000-0000-0000-0000000000a1","share_paise":20000,"weight":2},
    {"user_id":"00000000-0000-0000-0000-0000000000b1","share_paise":10000,"weight":1}]', 'food', null, null) $$,
  'update works');
select is((select sum(share_paise)::bigint from public.expense_splits where expense_id = (select v from ids where k='e')),
  30000::bigint, 'splits replaced and sum to new amount');

-- Outsider sees nothing and can't touch it.
select pg_temp.act_as('00000000-0000-0000-0000-0000000000e1');
select is((select count(*)::int from public.expenses), 0, 'outsider sees no expenses');
select throws_ok($$ select public.set_expense_deleted((select v from ids where k='e'), true) $$,
  'P0002', null, 'outsider cannot delete');

-- Soft delete keeps the row.
select pg_temp.act_as('00000000-0000-0000-0000-0000000000a1');
select public.set_expense_deleted((select v from ids where k='e'), true);
select isnt((select deleted_at from public.expenses where id = (select v from ids where k='e')), null, 'soft-deleted');

select * from finish();
rollback;

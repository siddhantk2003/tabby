begin;
select plan(6);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000a9', 'a9@test.dev', '{"full_name":"A"}'),
  ('00000000-0000-0000-0000-0000000000b9', 'b9@test.dev', '{"full_name":"B"}');

create function pg_temp.act_as(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;
create temp table ids (k text primary key, v uuid);
grant all on ids to authenticated;
set local role authenticated;

select pg_temp.act_as('00000000-0000-0000-0000-0000000000a9');
insert into ids values ('g', public.create_group('Trip', '🎒'));
create temp table code as select invite_code from public.groups where id = (select v from ids where k='g');
select pg_temp.act_as('00000000-0000-0000-0000-0000000000b9'); select public.join_group((select invite_code from code));
select pg_temp.act_as('00000000-0000-0000-0000-0000000000a9');

create function pg_temp.add(cid uuid) returns uuid language sql as $$
  select public.add_expense((select v from ids where k='g'), 'Chai', 200,
    '00000000-0000-0000-0000-0000000000a9', 'equal',
    '[{"user_id":"00000000-0000-0000-0000-0000000000a9","share_paise":100},
      {"user_id":"00000000-0000-0000-0000-0000000000b9","share_paise":100}]',
    'drinks', current_date, null, cid);
$$;

insert into ids values ('e1', pg_temp.add('11111111-2222-3333-4444-555555555555'));
insert into ids values ('e2', pg_temp.add('11111111-2222-3333-4444-555555555555'));
select is((select v from ids where k='e2'), (select v from ids where k='e1'), 'same client_id returns the same expense');
select is((select count(*)::int from public.expenses), 1, 'no duplicate expense');
select is((select count(*)::int from public.expense_splits), 2, 'no duplicate splits');
select is((select count(*)::int from public.activity where kind = 'expense_added'), 1, 'logged once');

-- A different person using the same client_id doesn't collide (it's per creator).
select pg_temp.act_as('00000000-0000-0000-0000-0000000000b9');
select isnt(pg_temp.add('11111111-2222-3333-4444-555555555555'), (select v from ids where k='e1'), 'per-creator ids');

-- Old-style calls without client_id still work.
select lives_ok($$ select public.add_expense((select v from ids where k='g'), 'Cab', 100,
  '00000000-0000-0000-0000-0000000000b9', 'equal',
  '[{"user_id":"00000000-0000-0000-0000-0000000000b9","share_paise":100}]') $$, 'no client_id is fine');

select * from finish();
rollback;

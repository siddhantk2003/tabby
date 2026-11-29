begin;
select plan(5);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000f1', 'o@fm.dev', '{"full_name":"Owner"}'),
  ('00000000-0000-0000-0000-0000000000f2', 'l@fm.dev', '{"full_name":"Leaver"}');

create function pg_temp.act_as(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;
create temp table ids (k text primary key, v uuid);
grant all on ids to authenticated;
set local role authenticated;

select pg_temp.act_as('00000000-0000-0000-0000-0000000000f1');
insert into ids values ('g', public.create_group('Trip', '🎒'));
create temp table code as select invite_code from public.groups where id = (select v from ids where k='g');
select pg_temp.act_as('00000000-0000-0000-0000-0000000000f2'); select public.join_group((select invite_code from code));

-- Owner pays 600 for both; Leaver pays back 300, then leaves.
select pg_temp.act_as('00000000-0000-0000-0000-0000000000f1');
insert into ids values ('e', public.add_expense((select v from ids where k='g'), 'Hotel', 600,
  '00000000-0000-0000-0000-0000000000f1', 'equal',
  '[{"user_id":"00000000-0000-0000-0000-0000000000f1","share_paise":300},
    {"user_id":"00000000-0000-0000-0000-0000000000f2","share_paise":300}]'));
select pg_temp.act_as('00000000-0000-0000-0000-0000000000f2');
select public.record_settlement((select v from ids where k='g'),
  '00000000-0000-0000-0000-0000000000f2', '00000000-0000-0000-0000-0000000000f1', 300);
select public.leave_group((select v from ids where k='g'));

select pg_temp.act_as('00000000-0000-0000-0000-0000000000f1');
create function pg_temp.edit(title text, amount bigint, s1 bigint, s2 bigint) returns void language sql as $$
  select public.update_expense((select v from ids where k='e'), title, amount,
    '00000000-0000-0000-0000-0000000000f1', 'equal',
    jsonb_build_array(
      jsonb_build_object('user_id','00000000-0000-0000-0000-0000000000f1','share_paise',s1),
      jsonb_build_object('user_id','00000000-0000-0000-0000-0000000000f2','share_paise',s2)),
    'stay', current_date, 'fixed typo');
$$;

select lives_ok($$ select pg_temp.edit('Hotel Mandovi', 600, 300, 300) $$, 'rename works with a former member in the split');
select is((select title from public.expenses where id = (select v from ids where k='e')), 'Hotel Mandovi', 'title saved');
select is(public.share_is_paid((select v from ids where k='e'), '00000000-0000-0000-0000-0000000000f2'), true, 'former member''s payment still ticks their share');
select throws_ok($$ select pg_temp.edit('Hotel', 800, 400, 400) $$, '22023', null, 'changing the money is refused');
select is((select amount_paise from public.expenses where id = (select v from ids where k='e')), 600::bigint, 'amount unchanged after refusal');

select * from finish();
rollback;

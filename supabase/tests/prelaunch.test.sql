begin;
select plan(18);

-- O owner, P and Q members, X outsider.
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000aa', 'o@pl.dev', '{"full_name":"Olive"}'),
  ('00000000-0000-0000-0000-0000000000bb', 'p@pl.dev', '{"full_name":"Pooja"}'),
  ('00000000-0000-0000-0000-0000000000cc', 'q@pl.dev', '{"full_name":"Qasim"}'),
  ('00000000-0000-0000-0000-0000000000dd', 'x@pl.dev', '{"full_name":"Xavier"}');

create function pg_temp.act_as(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;
create temp table ids (k text primary key, v uuid);
grant all on ids to authenticated;
set local role authenticated;

select pg_temp.act_as('00000000-0000-0000-0000-0000000000aa');
insert into ids values ('g', public.create_group('Trip', '🎒'));
create temp table code as select invite_code from public.groups where id = (select v from ids where k='g');
select pg_temp.act_as('00000000-0000-0000-0000-0000000000bb'); select public.join_group((select invite_code from code));
select pg_temp.act_as('00000000-0000-0000-0000-0000000000cc'); select public.join_group((select invite_code from code));

-- P pays 400 for P+Q; Q owes P 200.
select pg_temp.act_as('00000000-0000-0000-0000-0000000000bb');
insert into ids values ('e', public.add_expense((select v from ids where k='g'), 'Lunch', 400,
  '00000000-0000-0000-0000-0000000000bb', 'equal',
  '[{"user_id":"00000000-0000-0000-0000-0000000000bb","share_paise":200},
    {"user_id":"00000000-0000-0000-0000-0000000000cc","share_paise":200}]'));

-- ── Remove member ──
select pg_temp.act_as('00000000-0000-0000-0000-0000000000bb');
select throws_ok($$ select public.remove_member((select v from ids where k='g'), '00000000-0000-0000-0000-0000000000cc') $$,
  '42501', null, 'non-owner cannot remove');
select pg_temp.act_as('00000000-0000-0000-0000-0000000000aa');
select throws_ok($$ select public.remove_member((select v from ids where k='g'), '00000000-0000-0000-0000-0000000000cc') $$,
  'P0001', null, 'cannot remove someone who owes');
select throws_ok($$ select public.remove_member((select v from ids where k='g'), '00000000-0000-0000-0000-0000000000aa') $$,
  '22023', null, 'owner cannot remove themselves');

-- ── Edit payments ──
-- Q pays P 150 by mistake (should be 200), P confirms, then Q fixes it.
select pg_temp.act_as('00000000-0000-0000-0000-0000000000cc');
insert into ids values ('s', public.record_settlement((select v from ids where k='g'),
  '00000000-0000-0000-0000-0000000000cc', '00000000-0000-0000-0000-0000000000bb', 150));
select is(public.share_is_paid((select v from ids where k='e'), '00000000-0000-0000-0000-0000000000cc'), false, '150 does not cover the 200 share');
select pg_temp.act_as('00000000-0000-0000-0000-0000000000bb');
select public.confirm_settlement((select v from ids where k='s'));
select throws_ok($$ select public.update_settlement((select v from ids where k='s'), 200) $$, '42501', null, 'receiver cannot edit');

select pg_temp.act_as('00000000-0000-0000-0000-0000000000cc');
select throws_ok($$ select public.set_settlement_deleted((select v from ids where k='s'), true) $$,
  '42501', null, 'sender cannot delete a confirmed payment');
select lives_ok($$ select public.update_settlement((select v from ids where k='s'), 200) $$, 'sender edits a confirmed payment');
select is((select confirmed_at from public.settlements where id = (select v from ids where k='s')), null, 'edit needs re-confirmation');
select is(public.share_is_paid((select v from ids where k='e'), '00000000-0000-0000-0000-0000000000cc'), true, 'edited amount now ticks the share');
select is((select count(*)::int from public.activity where kind = 'settlement_edited'), 1, 'edit logged');
select is((select count(*)::int from public.group_balances where net_paise <> 0), 0, 'everyone settled after the fix');

select pg_temp.act_as('00000000-0000-0000-0000-0000000000bb');
select public.confirm_settlement((select v from ids where k='s'));
-- Receiver may delete a confirmed payment (e.g. it bounced), then restore.
select lives_ok($$ select public.set_settlement_deleted((select v from ids where k='s'), true) $$, 'receiver deletes confirmed payment');
select public.set_settlement_deleted((select v from ids where k='s'), false);

-- ── Now Q is settled: owner removes Q ──
select pg_temp.act_as('00000000-0000-0000-0000-0000000000aa');
select lives_ok($$ select public.remove_member((select v from ids where k='g'), '00000000-0000-0000-0000-0000000000cc') $$, 'owner removes settled member');
select is((select count(*)::int from public.activity where kind = 'member_removed'
           and actor_id = '00000000-0000-0000-0000-0000000000aa' and subject_id = '00000000-0000-0000-0000-0000000000cc'), 1,
  'logged as removed by owner');
select is((select count(*)::int from public.activity where kind = 'member_left'), 0, 'not logged as "left"');

-- ── Names on history ──
select is((select name from public.profiles where id = '00000000-0000-0000-0000-0000000000cc'), 'Qasim', 'owner still sees removed member''s name');
select pg_temp.act_as('00000000-0000-0000-0000-0000000000bb');
select is((select name from public.profiles where id = '00000000-0000-0000-0000-0000000000cc'), 'Qasim', 'other members too');
select pg_temp.act_as('00000000-0000-0000-0000-0000000000dd');
select is((select count(*)::int from public.profiles where id <> auth.uid()), 0, 'outsider still sees nobody');

select * from finish();
rollback;

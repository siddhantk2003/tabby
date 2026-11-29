begin;
select plan(15);

-- O owner, P member, X outsider.
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000001aa', 'o@dg.dev', '{"full_name":"Olive"}'),
  ('00000000-0000-0000-0000-0000000001bb', 'p@dg.dev', '{"full_name":"Pooja"}'),
  ('00000000-0000-0000-0000-0000000001dd', 'x@dg.dev', '{"full_name":"Xavier"}');

create function pg_temp.act_as(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;
create temp table ids (k text primary key, v uuid);
grant all on ids to authenticated;
create temp table code (c text);
grant all on code to authenticated;
set local role authenticated;

select pg_temp.act_as('00000000-0000-0000-0000-0000000001aa');
insert into ids values ('g', public.create_group('Trip', '🎒'));
insert into code select invite_code from public.groups where id = (select v from ids where k='g');
select pg_temp.act_as('00000000-0000-0000-0000-0000000001bb');
select public.join_group((select c from code));

-- ── Edit ──
select lives_ok($$ select public.update_group((select v from ids where k='g'), '  Goa 2026 ', '🏖️') $$, 'a member can rename');
select is((select name || icon from public.groups where id = (select v from ids where k='g')), 'Goa 2026🏖️', 'name trimmed, icon changed');
select throws_ok($$ select public.update_group((select v from ids where k='g'), '   ', '🎒') $$, '22023', null, 'blank name rejected');
select pg_temp.act_as('00000000-0000-0000-0000-0000000001dd');
select throws_ok($$ select public.update_group((select v from ids where k='g'), 'Hacked', '🎒') $$, '42501', null, 'outsider cannot rename');

-- P pays 400 for O+P: O owes P 200.
select pg_temp.act_as('00000000-0000-0000-0000-0000000001bb');
insert into ids values ('e', public.add_expense((select v from ids where k='g'), 'Lunch', 400,
  '00000000-0000-0000-0000-0000000001bb', 'equal',
  '[{"user_id":"00000000-0000-0000-0000-0000000001aa","share_paise":200},
    {"user_id":"00000000-0000-0000-0000-0000000001bb","share_paise":200}]'));

-- ── Delete ──
select throws_ok($$ select public.delete_group((select v from ids where k='g')) $$, '42501', null, 'member cannot delete');
select pg_temp.act_as('00000000-0000-0000-0000-0000000001aa');
select throws_ok($$ select public.delete_group((select v from ids where k='g')) $$, 'P0001', null, 'cannot delete while someone owes');

-- O pays P back; P confirms; now everyone is settled.
insert into ids values ('s', public.record_settlement((select v from ids where k='g'),
  '00000000-0000-0000-0000-0000000001aa', '00000000-0000-0000-0000-0000000001bb', 200));
select lives_ok($$ select public.delete_group((select v from ids where k='g')) $$, 'owner deletes a settled group');

-- Gone for everyone.
select is((select count(*)::int from public.groups where id = (select v from ids where k='g')), 0, 'owner no longer sees it');
select is((select count(*)::int from public.expenses where group_id = (select v from ids where k='g')), 0, 'its expenses are hidden');
select pg_temp.act_as('00000000-0000-0000-0000-0000000001bb');
select is((select count(*)::int from public.groups where id = (select v from ids where k='g')), 0, 'member no longer sees it');
select is((select count(*)::int from public.group_balances where group_id = (select v from ids where k='g')), 0, 'no balances left');
select throws_ok($$ select public.add_expense((select v from ids where k='g'), 'Late', 100,
  '00000000-0000-0000-0000-0000000001bb', 'equal',
  '[{"user_id":"00000000-0000-0000-0000-0000000001bb","share_paise":100}]') $$, '42501', null, 'cannot add to a deleted group');
select throws_ok($$ select public.update_group((select v from ids where k='g'), 'Back', '🎒') $$, '42501', null, 'cannot rename a deleted group');

-- Invite link is dead.
select pg_temp.act_as('00000000-0000-0000-0000-0000000001dd');
select is((select count(*)::int from public.preview_invite((select c from code))), 0, 'invite preview finds nothing');
select throws_ok($$ select public.join_group((select c from code)) $$, 'P0002', null, 'cannot join a deleted group');

select * from finish();
rollback;

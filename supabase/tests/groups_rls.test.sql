begin;
select plan(12);

-- Three users: alice (owner), bob (joins), eve (outsider).
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'alice@test.dev', '{"full_name":"Alice"}'),
  ('00000000-0000-0000-0000-00000000000b', 'bob@test.dev',   '{"full_name":"Bob"}'),
  ('00000000-0000-0000-0000-00000000000e', 'eve@test.dev',   '{"full_name":"Eve"}');

create function pg_temp.act_as(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;

set local role authenticated;

-- Alice creates a group.
select pg_temp.act_as('00000000-0000-0000-0000-00000000000a');
select lives_ok($$ select public.create_group('Goa, going, gone', '🏖️') $$, 'alice creates group');
select is((select count(*)::int from public.groups), 1, 'alice sees her group');
select is((select role from public.group_members where user_id = auth.uid()), 'owner', 'alice is owner');

-- Direct writes are blocked; only RPCs write.
select throws_ok($$ insert into public.groups (name, invite_code, created_by) values ('x', 'X', auth.uid()) $$,
  '42501', null, 'direct insert into groups is denied');

-- Eve can't see it.
select pg_temp.act_as('00000000-0000-0000-0000-00000000000e');
select is((select count(*)::int from public.groups), 0, 'outsider sees no groups');
select is((select count(*)::int from public.profiles where name = 'Alice'), 0, 'outsider cannot see alice profile');
select throws_ok($$ select public.join_group('NOPE') $$, 'P0002', 'invalid invite', 'bad code rejected');

-- Bob previews and joins with the code.
reset role;
create temp table code on commit drop as
  select id, invite_code from public.groups where created_by = '00000000-0000-0000-0000-00000000000a';
grant select on code to authenticated;
set local role authenticated;
select pg_temp.act_as('00000000-0000-0000-0000-00000000000b');
select is((select member_count from public.preview_invite((select invite_code from code))), 1, 'preview shows 1 member');
select lives_ok($$ select public.join_group(lower((select invite_code from code))) $$, 'bob joins (case-insensitive)');
select lives_ok($$ select public.join_group((select invite_code from code)) $$, 'joining twice is a no-op');
select is((select count(*)::int from public.profiles), 2, 'bob sees himself and alice');

-- Bob is not owner, so can't rotate the invite.
select throws_ok($$ select public.regenerate_invite((select id from code)) $$,
  '42501', null, 'member cannot regenerate invite');

select * from finish();
rollback;

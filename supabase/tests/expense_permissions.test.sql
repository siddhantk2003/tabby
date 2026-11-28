begin;
select plan(11);

-- O = owner, P = payer, M = other member.
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000a6', 'o6@test.dev', '{"full_name":"O"}'),
  ('00000000-0000-0000-0000-0000000000b6', 'p6@test.dev', '{"full_name":"P"}'),
  ('00000000-0000-0000-0000-0000000000c6', 'm6@test.dev', '{"full_name":"M"}');

create function pg_temp.act_as(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;
create temp table ids (k text primary key, v uuid);
grant all on ids to authenticated;
set local role authenticated;

select pg_temp.act_as('00000000-0000-0000-0000-0000000000a6');
insert into ids values ('g', public.create_group('Trip', '🎒'));
create temp table code as select invite_code from public.groups where id = (select v from ids where k='g');
select pg_temp.act_as('00000000-0000-0000-0000-0000000000b6'); select public.join_group((select invite_code from code));
select pg_temp.act_as('00000000-0000-0000-0000-0000000000c6'); select public.join_group((select invite_code from code));

-- M adds an expense that P paid (recording it on P's behalf).
insert into ids values ('e', public.add_expense((select v from ids where k='g'), 'Cab', 600,
  '00000000-0000-0000-0000-0000000000b6', 'equal',
  '[{"user_id":"00000000-0000-0000-0000-0000000000b6","share_paise":300},
    {"user_id":"00000000-0000-0000-0000-0000000000c6","share_paise":300}]'));

create function pg_temp.edit(title text) returns void language sql as $$
  select public.update_expense((select v from ids where k='e'), title, 600,
    '00000000-0000-0000-0000-0000000000b6', 'equal',
    '[{"user_id":"00000000-0000-0000-0000-0000000000b6","share_paise":300},
      {"user_id":"00000000-0000-0000-0000-0000000000c6","share_paise":300}]', 'travel', null, null);
$$;

-- M (not payer, not owner) is locked out, even though M created it.
select is(public.can_edit_expense((select v from ids where k='e')), false, 'M cannot edit');
select throws_ok($$ select pg_temp.edit('hacked') $$, '42501', null, 'M edit rejected');
select throws_ok($$ select public.set_expense_deleted((select v from ids where k='e'), true) $$, '42501', null, 'M delete rejected');
-- ...but as the creator, M may attach the first receipt.
select lives_ok($$ select public.set_expense_receipt((select v from ids where k='e'),
  (select v from ids where k='g')::text || '/firstrcpt01.jpg') $$, 'creator attaches first receipt');
select throws_ok($$ select public.set_expense_receipt((select v from ids where k='e'), null) $$, '42501', null, 'M cannot remove it afterwards');

-- P (payer) can edit and delete.
select pg_temp.act_as('00000000-0000-0000-0000-0000000000b6');
select is(public.can_edit_expense((select v from ids where k='e')), true, 'payer can edit');
select lives_ok($$ select pg_temp.edit('Cab to airport') $$, 'payer edits');

-- O (owner, not payer) can edit and delete/restore.
select pg_temp.act_as('00000000-0000-0000-0000-0000000000a6');
select lives_ok($$ select pg_temp.edit('Cab to airport (owner fix)') $$, 'owner edits');
select lives_ok($$ select public.set_expense_deleted((select v from ids where k='e'), true) $$, 'owner deletes');
select lives_ok($$ select public.set_expense_deleted((select v from ids where k='e'), false) $$, 'owner restores');

-- No-op receipt call is fine for anyone in the group (used on every save).
select pg_temp.act_as('00000000-0000-0000-0000-0000000000c6');
select lives_ok($$ select public.set_expense_receipt((select v from ids where k='e'),
  (select receipt_path from public.expenses where id = (select v from ids where k='e'))) $$, 'no-op receipt call allowed');

select * from finish();
rollback;

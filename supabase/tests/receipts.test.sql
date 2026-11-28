begin;
select plan(8);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000a5', 'a5@test.dev', '{"full_name":"A"}'),
  ('00000000-0000-0000-0000-0000000000e5', 'e5@test.dev', '{"full_name":"E"}');

create function pg_temp.act_as(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;
create temp table ids (k text primary key, v uuid);
grant all on ids to authenticated;
set local role authenticated;

select pg_temp.act_as('00000000-0000-0000-0000-0000000000a5');
insert into ids values ('g', public.create_group('Trip', '🎒'));
insert into ids values ('other', public.create_group('Other', '🎒'));
insert into ids values ('e', public.add_expense((select v from ids where k='g'), 'Dinner', 1000,
  '00000000-0000-0000-0000-0000000000a5', 'equal',
  '[{"user_id":"00000000-0000-0000-0000-0000000000a5","share_paise":1000}]'));

-- Member can upload into their group's folder.
select lives_ok($$ insert into storage.objects (bucket_id, name, owner)
  values ('receipts', (select v from ids where k='g')::text || '/abcdefgh12.jpg', auth.uid()) $$, 'member uploads');

select lives_ok($$ select public.set_expense_receipt((select v from ids where k='e'),
  (select v from ids where k='g')::text || '/abcdefgh12.jpg') $$, 'attach receipt');
select is((select count(*)::int from public.activity where kind = 'expense_edited'), 0, 'attaching a receipt is not logged as an edit');

select throws_ok($$ select public.set_expense_receipt((select v from ids where k='e'),
  (select v from ids where k='other')::text || '/abcdefgh12.jpg') $$, '22023', null, 'receipt from another group rejected');
select throws_ok($$ select public.set_expense_receipt((select v from ids where k='e'), '../../etc/passwd') $$,
  '22023', null, 'garbage path rejected');

-- Outsider: can't see or upload.
select pg_temp.act_as('00000000-0000-0000-0000-0000000000e5');
select is((select count(*)::int from storage.objects where bucket_id = 'receipts'), 0, 'outsider sees no receipts');
select throws_ok($$ insert into storage.objects (bucket_id, name, owner)
  values ('receipts', (select v from ids where k='g')::text || '/evil12345.jpg', auth.uid()) $$,
  '42501', null, 'outsider cannot upload');
select throws_ok($$ select public.set_expense_receipt((select v from ids where k='e'), null) $$,
  'P0002', null, 'outsider cannot detach');

select * from finish();
rollback;

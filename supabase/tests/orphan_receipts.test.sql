begin;
select plan(4);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000e9', 'or@test.dev', '{"full_name":"O"}');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000e9","role":"authenticated"}', true);
create temp table ids (k text primary key, v uuid);
insert into ids values ('g', public.create_group('Trip', '🎒'));
insert into ids values ('e', public.add_expense((select v from ids where k='g'), 'Dinner', 100,
  '00000000-0000-0000-0000-0000000000e9', 'equal', '[{"user_id":"00000000-0000-0000-0000-0000000000e9","share_paise":100}]'));

insert into storage.objects (bucket_id, name, created_at) values
  ('receipts', (select v from ids where k='g') || '/attached0001.jpg', now() - interval '3 days'),
  ('receipts', (select v from ids where k='g') || '/abandoned001.jpg', now() - interval '3 days'),
  ('receipts', (select v from ids where k='g') || '/justnow00001.jpg', now());
update public.expenses set receipt_path = (select v from ids where k='g') || '/attached0001.jpg'
  where id = (select v from ids where k='e');

select is((select array_agg(split_part(name, '/', 2)) from public.orphan_receipts() where name like (select v from ids where k='g') || '/%'), array['abandoned001.jpg'],
  'only the old, unreferenced file is an orphan');

-- Soft-deleted expenses keep their receipt (they can be restored).
update public.expenses set deleted_at = now() where id = (select v from ids where k='e');
select is((select count(*)::int from public.orphan_receipts() where name like '%attached0001%'), 0, 'deleted expense keeps its receipt');

-- Regular users can't call it.
set local role authenticated;
select throws_ok($$ select * from public.orphan_receipts() $$, '42501', null, 'users cannot list orphans');
reset role;
select is((select count(*)::int from public.orphan_receipts() where name like (select v from ids where k='g') || '/%'), 1, 'still callable by the server');

select * from finish();
rollback;

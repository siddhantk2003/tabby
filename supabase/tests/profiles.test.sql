begin;
select plan(7);
insert into auth.users (id, email, raw_user_meta_data)
values ('00000000-0000-0000-0000-0000000000a4', 'p@test.dev', '{"full_name":"P"}');
select lives_ok($$ update public.profiles set upi_id = 'p.name-1@okaxis' where id = '00000000-0000-0000-0000-0000000000a4' $$, 'valid UPI saves');
select lives_ok($$ update public.profiles set upi_id = null where id = '00000000-0000-0000-0000-0000000000a4' $$, 'UPI can be cleared');
select throws_ok($$ update public.profiles set upi_id = 'not-a-upi' where id = '00000000-0000-0000-0000-0000000000a4' $$, '23514', null, 'invalid UPI rejected');
select is((select name from public.profiles where id = '00000000-0000-0000-0000-0000000000a4'), 'P', 'profile auto-created from signup');
select throws_ok($$ update public.profiles set name = '   ' where id = '00000000-0000-0000-0000-0000000000a4' $$, '23514', null, 'blank name rejected');
insert into auth.users (id, email, raw_user_meta_data)
values ('00000000-0000-0000-0000-0000000000a5', 'blank.name@test.dev', '{"full_name":"   "}');
select is((select name from public.profiles where id = '00000000-0000-0000-0000-0000000000a5'), 'blank.name', 'blank Google name falls back to the email name');
insert into auth.users (id, email, raw_user_meta_data)
values ('00000000-0000-0000-0000-0000000000a6', 'q@test.dev', '{"full_name":"  Qasim  "}');
select is((select name from public.profiles where id = '00000000-0000-0000-0000-0000000000a6'), 'Qasim', 'signup name is trimmed');
select * from finish();
rollback;

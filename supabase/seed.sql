-- Local demo data. Runs on `supabase db reset` (never on a real project).
-- Sign in as any of these with a magic link; the emails land in Mailpit (http://127.0.0.1:54324):
--   riya.test@example.com · arjun.test@example.com · neha.test@example.com · kabir.test@example.com

-- Users. GoTrue needs the token columns to be '' rather than NULL, plus an email identity.
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change
)
select '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email, '', now(),
       '{"provider":"email","providers":["email"]}', jsonb_build_object('full_name', u.name), now(), now(),
       '', '', '', ''
from (values
  ('aaaaaaaa-0000-0000-0000-000000000001'::uuid, 'riya.test@example.com',  'Riya Sharma'),
  ('aaaaaaaa-0000-0000-0000-000000000002'::uuid, 'arjun.test@example.com', 'Arjun Mehta'),
  ('aaaaaaaa-0000-0000-0000-000000000003'::uuid, 'neha.test@example.com',  'Neha Rao'),
  ('aaaaaaaa-0000-0000-0000-000000000004'::uuid, 'kabir.test@example.com', 'Kabir Singh')
) as u(id, email, name);

insert into auth.identities (id, user_id, provider_id, provider, identity_data, created_at, updated_at, last_sign_in_at)
select gen_random_uuid(), id, id::text, 'email',
       jsonb_build_object('sub', id::text, 'email', email, 'email_verified', true), now(), now(), now()
from auth.users where email like '%.test@example.com';

-- Riya has a UPI ID so "Pay via UPI" shows up for whoever owes her.
update public.profiles set upi_id = 'riya.sharma@okaxis' where id = 'aaaaaaaa-0000-0000-0000-000000000001';

-- Act as a user for the RPCs below (they read auth.uid() from these claims).
create function pg_temp.act_as(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;

do $$
declare
  riya  uuid := 'aaaaaaaa-0000-0000-0000-000000000001';
  arjun uuid := 'aaaaaaaa-0000-0000-0000-000000000002';
  neha  uuid := 'aaaaaaaa-0000-0000-0000-000000000003';
  kabir uuid := 'aaaaaaaa-0000-0000-0000-000000000004';
  g uuid;
  code text;
begin
  perform pg_temp.act_as(riya);
  g := public.create_group('Goa trip', '🏖️');
  select invite_code into code from public.groups where id = g;

  perform pg_temp.act_as(arjun); perform public.join_group(code);
  perform pg_temp.act_as(neha);  perform public.join_group(code);
  perform pg_temp.act_as(kabir); perform public.join_group(code);

  -- Kabir: dinner ₹3,200.50 split 33.33/33.33/33.34% between Riya, Arjun, Neha.
  perform public.add_expense(g, 'Dinner at Britto''s', 320050, kabir, 'percent', jsonb_build_array(
    jsonb_build_object('user_id', riya,  'share_paise', 106672, 'weight', 3333),
    jsonb_build_object('user_id', arjun, 'share_paise', 106673, 'weight', 3333),
    jsonb_build_object('user_id', neha,  'share_paise', 106705, 'weight', 3334)), 'food', current_date);

  -- Arjun: cab ₹800 equally among 4.
  perform pg_temp.act_as(arjun);
  perform public.add_expense(g, 'Cab to Baga', 80000, arjun, 'equal', jsonb_build_array(
    jsonb_build_object('user_id', riya,  'share_paise', 20000),
    jsonb_build_object('user_id', arjun, 'share_paise', 20000),
    jsonb_build_object('user_id', neha,  'share_paise', 20000),
    jsonb_build_object('user_id', kabir, 'share_paise', 20000)), 'travel', current_date - 1);

  -- Riya: stay ₹5,000 equally among 4.
  perform pg_temp.act_as(riya);
  perform public.add_expense(g, 'Stay in Anjuna', 500000, riya, 'equal', jsonb_build_array(
    jsonb_build_object('user_id', riya,  'share_paise', 125000),
    jsonb_build_object('user_id', arjun, 'share_paise', 125000),
    jsonb_build_object('user_id', neha,  'share_paise', 125000),
    jsonb_build_object('user_id', kabir, 'share_paise', 125000)), 'stay', current_date - 1);

  -- A second, smaller group so the Overview has more than one card.
  perform pg_temp.act_as(kabir);
  g := public.create_group('Coffee & catchups', '☕');
  select invite_code into code from public.groups where id = g;
  perform pg_temp.act_as(neha); perform public.join_group(code);
  perform public.add_expense(g, 'A very necessary coffee', 75000, neha, 'equal', jsonb_build_array(
    jsonb_build_object('user_id', neha,  'share_paise', 37500),
    jsonb_build_object('user_id', kabir, 'share_paise', 37500)), 'drinks', current_date);
end $$;

-- Names must have at least one visible character (the app already checks; the database
-- allowed "   " from a direct API call). Signup falls back to the email name when the
-- Google name is blank, so the stricter rule can't make sign-up fail.

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, name, avatar_url)
  values (
    new.id,
    left(coalesce(
      nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''),
      nullif(btrim(new.raw_user_meta_data ->> 'name'), ''),
      nullif(btrim(split_part(new.email, '@', 1)), ''),
      'Friend'
    ), 60),
    new.raw_user_meta_data ->> 'avatar_url'
  );
  return new;
end $$;

-- Fix any existing blank names before tightening the rule.
update public.profiles set name = 'Friend' where btrim(name) = '';

alter table public.profiles drop constraint profiles_name_check;
alter table public.profiles add constraint profiles_name_check
  check (char_length(btrim(name)) between 1 and 60);

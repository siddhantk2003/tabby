-- Milestone 2: groups, membership, invites.
-- Clients only READ these tables directly; every write goes through the RPCs below.

create table public.groups (
  id           uuid primary key default gen_random_uuid(),
  name         text not null check (char_length(btrim(name)) between 1 and 50),
  icon         text not null default '🎒' check (char_length(icon) between 1 and 8),
  invite_code  text not null unique,
  created_by   uuid not null references public.profiles (id),
  created_at   timestamptz not null default now(),
  archived_at  timestamptz
);

create table public.group_members (
  group_id   uuid not null references public.groups (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  role       text not null default 'member' check (role in ('owner', 'member')),
  joined_at  timestamptz not null default now(),
  primary key (group_id, user_id)
);
create index group_members_user_idx on public.group_members (user_id);

alter table public.groups enable row level security;
alter table public.group_members enable row level security;

-- Security-definer helpers so policies don't recurse through group_members' own RLS.
create or replace function public.is_group_member(gid uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.group_members
    where group_id = gid and user_id = auth.uid()
  );
$$;

create or replace function public.shares_group_with(other uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.group_members a
    join public.group_members b on b.group_id = a.group_id
    where a.user_id = auth.uid() and b.user_id = other
  );
$$;

create policy "groups: members read" on public.groups
  for select to authenticated using (public.is_group_member(id));

create policy "group_members: members read" on public.group_members
  for select to authenticated using (public.is_group_member(group_id));

-- Profiles: also visible to people you share a group with.
drop policy "profiles: read own" on public.profiles;
create policy "profiles: read own or groupmates" on public.profiles
  for select to authenticated
  using (id = auth.uid() or public.shares_group_with(id));

-- Invite codes: 10 chars, unambiguous alphabet (no 0/O/1/I/L).
create or replace function public.generate_invite_code()
returns text language plpgsql volatile set search_path = '' as $$
declare
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  bytes bytea := extensions.gen_random_bytes(10);
  code text := '';
begin
  for i in 0..9 loop
    code := code || substr(alphabet, 1 + (get_byte(bytes, i) % length(alphabet)), 1);
  end loop;
  return code;
end $$;

-- RPC: create a group; caller becomes owner.
create or replace function public.create_group(p_name text, p_icon text default '🎒')
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  gid uuid;
begin
  if uid is null then raise exception 'not authenticated' using errcode = '28000'; end if;

  insert into public.groups (name, icon, invite_code, created_by)
  values (btrim(p_name), coalesce(nullif(btrim(p_icon), ''), '🎒'),
          public.generate_invite_code(), uid)
  returning id into gid;

  insert into public.group_members (group_id, user_id, role) values (gid, uid, 'owner');
  return gid;
end $$;

-- RPC: what the join page shows before you accept (no membership needed).
create or replace function public.preview_invite(p_code text)
returns table (group_id uuid, name text, icon text, member_count int, already_member boolean)
language sql stable security definer set search_path = '' as $$
  select g.id, g.name, g.icon,
         (select count(*)::int from public.group_members m where m.group_id = g.id),
         exists (select 1 from public.group_members m
                 where m.group_id = g.id and m.user_id = auth.uid())
  from public.groups g
  where g.invite_code = upper(btrim(p_code)) and g.archived_at is null
    and auth.uid() is not null;
$$;

-- RPC: join by invite code. Idempotent.
create or replace function public.join_group(p_code text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  gid uuid;
begin
  if uid is null then raise exception 'not authenticated' using errcode = '28000'; end if;

  select id into gid from public.groups
  where invite_code = upper(btrim(p_code)) and archived_at is null;
  if gid is null then raise exception 'invalid invite' using errcode = 'P0002'; end if;

  insert into public.group_members (group_id, user_id) values (gid, uid)
  on conflict do nothing;
  return gid;
end $$;

-- RPC: owner rotates the invite code (old links stop working).
create or replace function public.regenerate_invite(p_group uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare
  code text := public.generate_invite_code();
begin
  if not exists (select 1 from public.group_members
                 where group_id = p_group and user_id = auth.uid() and role = 'owner') then
    raise exception 'only the group owner can do that' using errcode = '42501';
  end if;
  update public.groups set invite_code = code where id = p_group;
  return code;
end $$;

-- RPC: rename / change icon (any member).
create or replace function public.update_group(p_group uuid, p_name text, p_icon text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_group_member(p_group) then
    raise exception 'not a member' using errcode = '42501';
  end if;
  update public.groups
  set name = btrim(p_name), icon = coalesce(nullif(btrim(p_icon), ''), icon)
  where id = p_group;
end $$;

revoke execute on function public.generate_invite_code() from public, anon, authenticated;
revoke execute on function
  public.create_group(text, text), public.preview_invite(text), public.join_group(text),
  public.regenerate_invite(uuid), public.update_group(uuid, text, text)
  from public, anon;
grant execute on function
  public.create_group(text, text), public.preview_invite(text), public.join_group(text),
  public.regenerate_invite(uuid), public.update_group(uuid, text, text)
  to authenticated;

-- Realtime: members list updates live.
alter publication supabase_realtime add table public.group_members;

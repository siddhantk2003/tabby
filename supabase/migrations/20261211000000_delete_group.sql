-- Edit and delete groups.
--  * Any member can rename the group or change its icon (update_group, unchanged).
--  * Only the owner can delete it, and only once everyone is settled up.
--  * Deletes are soft (groups.deleted_at). A deleted group disappears for everyone: the
--    membership helpers below ignore it, so every RLS policy and RPC built on them does too.

alter table public.groups add column deleted_at timestamptz;

-- Membership helpers: a deleted group has no members as far as access goes.
create or replace function public.is_group_member(gid uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.group_members m
    join public.groups g on g.id = m.group_id
    where m.group_id = gid and m.user_id = auth.uid() and g.deleted_at is null
  );
$$;

create or replace function public.shares_group_with(other uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.group_members a
    join public.group_members b on b.group_id = a.group_id
    join public.groups g on g.id = a.group_id
    where a.user_id = auth.uid() and b.user_id = other and g.deleted_at is null
  );
$$;

create or replace function public.in_my_groups_history(other uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.shares_group_with(other) or exists (
    select 1 from public.group_members me
    join public.groups g on g.id = me.group_id and g.deleted_at is null
    where me.user_id = auth.uid() and (
      exists (select 1 from public.activity a
              where a.group_id = me.group_id and (a.actor_id = other or a.subject_id = other))
      or exists (select 1 from public.expenses e
                 where e.group_id = me.group_id and (e.paid_by = other or e.created_by = other))
      or exists (select 1 from public.settlements s
                 where s.group_id = me.group_id and other in (s.from_user, s.to_user))
    )
  );
$$;

-- Invite links to a deleted group stop working.
create or replace function public.preview_invite(p_code text)
returns table (group_id uuid, name text, icon text, member_count int, already_member boolean)
language sql stable security definer set search_path = '' as $$
  select g.id, g.name, g.icon,
         (select count(*)::int from public.group_members m where m.group_id = g.id),
         exists (select 1 from public.group_members m
                 where m.group_id = g.id and m.user_id = auth.uid())
  from public.groups g
  where g.invite_code = upper(btrim(p_code)) and g.archived_at is null and g.deleted_at is null
    and auth.uid() is not null;
$$;

create or replace function public.join_group(p_code text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  gid uuid;
begin
  if uid is null then raise exception 'not authenticated' using errcode = '28000'; end if;

  select id into gid from public.groups
  where invite_code = upper(btrim(p_code)) and archived_at is null and deleted_at is null;
  if gid is null then raise exception 'invalid invite' using errcode = 'P0002'; end if;

  insert into public.group_members (group_id, user_id) values (gid, uid)
  on conflict do nothing;
  return gid;
end $$;

-- Rename / change icon: any member; the name must not be blank.
create or replace function public.update_group(p_group uuid, p_name text, p_icon text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_group_member(p_group) then
    raise exception 'not a member' using errcode = '42501';
  end if;
  if char_length(btrim(coalesce(p_name, ''))) not between 1 and 50 then
    raise exception 'give the group a name (up to 50 characters)' using errcode = '22023';
  end if;
  update public.groups
  set name = btrim(p_name), icon = coalesce(nullif(btrim(p_icon), ''), icon)
  where id = p_group;
end $$;

-- Delete: owner only, and only when nobody owes anybody (so no debts silently vanish).
create or replace function public.delete_group(p_group uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.group_members m
                 join public.groups g on g.id = m.group_id and g.deleted_at is null
                 where m.group_id = p_group and m.user_id = auth.uid() and m.role = 'owner') then
    raise exception 'only the group owner can delete it' using errcode = '42501';
  end if;
  if exists (select 1 from public.group_members m
             where m.group_id = p_group and public.member_net(p_group, m.user_id) <> 0) then
    raise exception 'everyone needs to be settled up first' using errcode = 'P0001';
  end if;
  update public.groups set deleted_at = clock_timestamp() where id = p_group;
end $$;

revoke execute on function public.delete_group(uuid) from public, anon;
grant execute on function public.delete_group(uuid) to authenticated;

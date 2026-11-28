-- Milestone 5: settlements (recorded payments between members) and an activity feed.

create table public.settlements (
  id            uuid primary key default gen_random_uuid(),
  group_id      uuid not null references public.groups (id) on delete cascade,
  from_user     uuid not null references public.profiles (id),
  to_user       uuid not null references public.profiles (id),
  amount_paise  bigint not null check (amount_paise > 0 and amount_paise <= 100000000000),
  note          text check (char_length(note) <= 200),
  created_by    uuid not null references public.profiles (id),
  created_at    timestamptz not null default now(),
  deleted_at    timestamptz,
  check (from_user <> to_user)
);
create index settlements_group_idx on public.settlements (group_id, created_at desc) where deleted_at is null;

alter table public.settlements enable row level security;
create policy "settlements: members read" on public.settlements
  for select to authenticated using (public.is_group_member(group_id));

-- Balances now include settlements: paying someone raises your net, receiving lowers it.
create or replace view public.group_balances
with (security_invoker = true) as
select
  m.group_id,
  m.user_id,
  coalesce(p.paid, 0) - coalesce(o.owed, 0) + coalesce(ss.sent, 0) - coalesce(sr.received, 0) as net_paise
from public.group_members m
left join (
  select group_id, paid_by as user_id, sum(amount_paise)::bigint as paid
  from public.expenses where deleted_at is null
  group by group_id, paid_by
) p on p.group_id = m.group_id and p.user_id = m.user_id
left join (
  select e.group_id, s.user_id, sum(s.share_paise)::bigint as owed
  from public.expense_splits s join public.expenses e on e.id = s.expense_id
  where e.deleted_at is null
  group by e.group_id, s.user_id
) o on o.group_id = m.group_id and o.user_id = m.user_id
left join (
  select group_id, from_user as user_id, sum(amount_paise)::bigint as sent
  from public.settlements where deleted_at is null
  group by group_id, from_user
) ss on ss.group_id = m.group_id and ss.user_id = m.user_id
left join (
  select group_id, to_user as user_id, sum(amount_paise)::bigint as received
  from public.settlements where deleted_at is null
  group by group_id, to_user
) sr on sr.group_id = m.group_id and sr.user_id = m.user_id;

-- One definition of "net" for server-side checks (definer, so it sees all rows).
create or replace function public.member_net(p_group uuid, p_user uuid)
returns bigint language sql stable security definer set search_path = '' as $$
  select
      coalesce((select sum(amount_paise) from public.expenses
                where group_id = p_group and paid_by = p_user and deleted_at is null), 0)
    - coalesce((select sum(s.share_paise) from public.expense_splits s
                join public.expenses e on e.id = s.expense_id
                where e.group_id = p_group and s.user_id = p_user and e.deleted_at is null), 0)
    + coalesce((select sum(amount_paise) from public.settlements
                where group_id = p_group and from_user = p_user and deleted_at is null), 0)
    - coalesce((select sum(amount_paise) from public.settlements
                where group_id = p_group and to_user = p_user and deleted_at is null), 0);
$$;
revoke execute on function public.member_net(uuid, uuid) from public, anon, authenticated;

-- leave_group now uses member_net (so settlements count).
create or replace function public.leave_group(p_group uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  my_role text;
  next_owner uuid;
begin
  select role into my_role from public.group_members where group_id = p_group and user_id = uid;
  if my_role is null then raise exception 'not a member' using errcode = '42501'; end if;
  if public.member_net(p_group, uid) <> 0 then
    raise exception 'settle up before leaving' using errcode = 'P0001';
  end if;

  delete from public.group_members where group_id = p_group and user_id = uid;

  if my_role = 'owner' then
    select user_id into next_owner from public.group_members
    where group_id = p_group order by joined_at limit 1;
    if next_owner is null then
      update public.groups set archived_at = now() where id = p_group;
    else
      update public.group_members set role = 'owner' where group_id = p_group and user_id = next_owner;
    end if;
  end if;
end $$;

-- Record a payment. Only the payer or the receiver can record it.
create or replace function public.record_settlement(
  p_group uuid, p_from uuid, p_to uuid, p_amount bigint, p_note text default null
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  sid uuid;
begin
  if not public.is_group_member(p_group) then
    raise exception 'not a member of this group' using errcode = '42501';
  end if;
  if p_from = p_to then
    raise exception 'you can''t pay yourself' using errcode = '22023';
  end if;
  if uid not in (p_from, p_to) then
    raise exception 'only the payer or receiver can record a payment' using errcode = '42501';
  end if;
  if (select count(*) from public.group_members
      where group_id = p_group and user_id in (p_from, p_to)) <> 2 then
    raise exception 'both people must be in the group' using errcode = '22023';
  end if;

  insert into public.settlements (group_id, from_user, to_user, amount_paise, note, created_by)
  values (p_group, p_from, p_to, p_amount, nullif(btrim(p_note), ''), uid)
  returning id into sid;
  return sid;
end $$;

-- Undo / restore a recorded payment (either party).
create or replace function public.set_settlement_deleted(p_settlement uuid, p_deleted boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.settlements
                 where id = p_settlement and auth.uid() in (from_user, to_user)
                   and public.is_group_member(group_id)) then
    raise exception 'payment not found' using errcode = 'P0002';
  end if;
  update public.settlements
  set deleted_at = case when p_deleted then now() else null end
  where id = p_settlement;
end $$;

revoke execute on function
  public.record_settlement(uuid, uuid, uuid, bigint, text), public.set_settlement_deleted(uuid, boolean)
  from public, anon;
grant execute on function
  public.record_settlement(uuid, uuid, uuid, bigint, text), public.set_settlement_deleted(uuid, boolean)
  to authenticated;

-- ── Activity feed ──────────────────────────────────────────────────────────────
-- Written only by triggers, so it can't be forged or forgotten.
create table public.activity (
  id             uuid primary key default gen_random_uuid(),
  group_id       uuid not null references public.groups (id) on delete cascade,
  actor_id       uuid references public.profiles (id) on delete set null,
  kind           text not null check (kind in (
                   'expense_added', 'expense_edited', 'expense_deleted', 'expense_restored',
                   'settlement_added', 'settlement_deleted',
                   'member_joined', 'member_left')),
  expense_id     uuid references public.expenses (id) on delete cascade,
  settlement_id  uuid references public.settlements (id) on delete cascade,
  subject_id     uuid references public.profiles (id) on delete set null, -- the other person, if any
  title          text,
  amount_paise   bigint,
  -- clock_timestamp(), not now(): several events in one transaction (e.g. create group +
  -- join) must still sort in the order they happened.
  created_at     timestamptz not null default clock_timestamp()
);
create index activity_group_idx on public.activity (group_id, created_at desc);

alter table public.activity enable row level security;
create policy "activity: members read" on public.activity
  for select to authenticated using (public.is_group_member(group_id));

create or replace function public.log_expense_activity()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  k text;
begin
  if tg_op = 'INSERT' then
    k := 'expense_added';
  elsif old.deleted_at is null and new.deleted_at is not null then
    k := 'expense_deleted';
  elsif old.deleted_at is not null and new.deleted_at is null then
    k := 'expense_restored';
  elsif new.deleted_at is not null then
    return new; -- changes to an already-deleted expense aren't news
  else
    -- Only update_expense reaches here (it always touches the row, even for splits-only edits).
    k := 'expense_edited';
  end if;
  insert into public.activity (group_id, actor_id, kind, expense_id, subject_id, title, amount_paise)
  values (new.group_id, coalesce(auth.uid(), new.created_by), k, new.id, new.paid_by, new.title, new.amount_paise);
  return new;
end $$;

create trigger expenses_activity after insert or update on public.expenses
  for each row execute function public.log_expense_activity();

create or replace function public.log_settlement_activity()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    insert into public.activity (group_id, actor_id, kind, settlement_id, subject_id, amount_paise)
    values (new.group_id, coalesce(auth.uid(), new.created_by), 'settlement_added', new.id, new.to_user, new.amount_paise);
  elsif old.deleted_at is null and new.deleted_at is not null then
    insert into public.activity (group_id, actor_id, kind, settlement_id, subject_id, amount_paise)
    values (new.group_id, coalesce(auth.uid(), new.created_by), 'settlement_deleted', new.id, new.to_user, new.amount_paise);
  end if;
  return new;
end $$;

create trigger settlements_activity after insert or update on public.settlements
  for each row execute function public.log_settlement_activity();

create or replace function public.log_member_activity()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    insert into public.activity (group_id, actor_id, kind)
    values (new.group_id, new.user_id, 'member_joined');
    return new;
  else
    -- Skip when the whole group is being deleted (cascade).
    if exists (select 1 from public.groups where id = old.group_id) then
      insert into public.activity (group_id, actor_id, kind)
      values (old.group_id, old.user_id, 'member_left');
    end if;
    return old;
  end if;
end $$;

create trigger group_members_activity after insert or delete on public.group_members
  for each row execute function public.log_member_activity();

alter publication supabase_realtime add table public.settlements, public.activity;

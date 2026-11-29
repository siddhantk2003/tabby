-- Pre-launch fixes:
--  (a) people who left a group keep their names on its history
--  (b) the owner can remove a (settled) member
--  (c) payments can be corrected: the sender edits, the receiver re-confirms;
--      once confirmed, only the receiver can delete it

-- ── (a) Names on history ────────────────────────────────────────────────────
-- Visible: anyone who is, or ever was, part of a group I'm in (paid, owed, sent or
-- received a payment, or appears in its activity). Not just current members.
create or replace function public.in_my_groups_history(other uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.shares_group_with(other) or exists (
    select 1 from public.group_members me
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

drop policy "profiles: read own or groupmates" on public.profiles;
create policy "profiles: read own, groupmates or group history" on public.profiles
  for select to authenticated
  using (id = auth.uid() or public.in_my_groups_history(id));

-- ── (b) Remove a member ─────────────────────────────────────────────────────
alter table public.activity drop constraint activity_kind_check;
alter table public.activity add constraint activity_kind_check check (kind in (
  'expense_added', 'expense_edited', 'expense_deleted', 'expense_restored',
  'settlement_added', 'settlement_edited', 'settlement_deleted',
  'member_joined', 'member_left', 'member_removed'));

create or replace function public.remove_member(p_group uuid, p_user uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.group_members
                 where group_id = p_group and user_id = auth.uid() and role = 'owner') then
    raise exception 'only the group owner can remove people' using errcode = '42501';
  end if;
  if p_user = auth.uid() then
    raise exception 'use Leave group to leave' using errcode = '22023';
  end if;
  if not exists (select 1 from public.group_members where group_id = p_group and user_id = p_user) then
    raise exception 'they''re not in this group' using errcode = 'P0002';
  end if;
  if public.member_net(p_group, p_user) <> 0 then
    raise exception 'they need to be settled up first' using errcode = 'P0001';
  end if;
  -- Tell the activity trigger this was a removal, not someone leaving.
  perform set_config('tabby.removed_by', auth.uid()::text, true);
  delete from public.group_members where group_id = p_group and user_id = p_user;
  perform set_config('tabby.removed_by', '', true);
end $$;

revoke execute on function public.remove_member(uuid, uuid) from public, anon;
grant execute on function public.remove_member(uuid, uuid) to authenticated;

create or replace function public.log_member_activity()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  remover text := nullif(current_setting('tabby.removed_by', true), '');
begin
  if tg_op = 'INSERT' then
    insert into public.activity (group_id, actor_id, kind)
    values (new.group_id, new.user_id, 'member_joined');
    return new;
  end if;
  -- Skip when the whole group is being deleted (cascade).
  if exists (select 1 from public.groups where id = old.group_id) then
    if remover is not null then
      insert into public.activity (group_id, actor_id, kind, subject_id)
      values (old.group_id, remover::uuid, 'member_removed', old.user_id);
    else
      insert into public.activity (group_id, actor_id, kind)
      values (old.group_id, old.user_id, 'member_left');
    end if;
  end if;
  return old;
end $$;

-- ── (c) Correcting payments ─────────────────────────────────────────────────
-- Tick off the sender's unpaid shares of the receiver's expenses, oldest first, as far as
-- the payment covers (shared by record_settlement and update_settlement).
create or replace function public._allocate_settlement(p_settlement uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  s record;
  remaining bigint;
  r record;
begin
  select * into s from public.settlements where id = p_settlement;
  delete from public.settlement_allocations where settlement_id = p_settlement;
  if s.deleted_at is not null or s.expense_id is not null then return; end if;
  remaining := s.amount_paise;
  for r in
    select e.id as expense_id, sp.share_paise
    from public.expenses e
    join public.expense_splits sp on sp.expense_id = e.id and sp.user_id = s.from_user
    where e.group_id = s.group_id and e.paid_by = s.to_user and e.deleted_at is null
      and sp.share_paise > 0
      and not public.share_is_paid(e.id, s.from_user)
    order by e.spent_at, e.created_at
  loop
    exit when r.share_paise > remaining;
    insert into public.settlement_allocations (settlement_id, expense_id, user_id, amount_paise)
    values (p_settlement, r.expense_id, s.from_user, r.share_paise);
    remaining := remaining - r.share_paise;
  end loop;
end $$;
revoke execute on function public._allocate_settlement(uuid) from public, anon, authenticated;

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
  if uid is distinct from p_from then
    raise exception 'only the person who paid can record a payment' using errcode = '42501';
  end if;
  if (select count(*) from public.group_members
      where group_id = p_group and user_id in (p_from, p_to)) <> 2 then
    raise exception 'both people must be in the group' using errcode = '22023';
  end if;

  insert into public.settlements (group_id, from_user, to_user, amount_paise, note, created_by)
  values (p_group, p_from, p_to, p_amount, nullif(btrim(p_note), ''), uid)
  returning id into sid;
  perform public._allocate_settlement(sid);
  return sid;
end $$;

-- The sender fixes the amount. It needs confirming again, and its expense ticks are redone.
-- (A per-expense payment is fixed by undoing it and marking the share paid again.)
create or replace function public.update_settlement(p_settlement uuid, p_amount bigint)
returns void language plpgsql security definer set search_path = '' as $$
declare
  s record;
begin
  select * into s from public.settlements
  where id = p_settlement and deleted_at is null and public.is_group_member(group_id);
  if s.id is null then raise exception 'payment not found' using errcode = 'P0002'; end if;
  if s.from_user is distinct from auth.uid() then
    raise exception 'only the person who paid can change it' using errcode = '42501';
  end if;
  if s.expense_id is not null then
    raise exception 'undo this expense payment and mark it paid again instead' using errcode = '22023';
  end if;
  if p_amount is null or p_amount <= 0 or p_amount > 100000000000 then
    raise exception 'enter a valid amount' using errcode = '22023';
  end if;
  if p_amount = s.amount_paise then return; end if;

  update public.settlements
  set amount_paise = p_amount, confirmed_at = null, confirmed_by = null
  where id = p_settlement;
  perform public._allocate_settlement(p_settlement);
end $$;

revoke execute on function public.update_settlement(uuid, bigint) from public, anon;
grant execute on function public.update_settlement(uuid, bigint) to authenticated;

-- Delete / restore. Unconfirmed: either party. Confirmed: only the receiver, since they're the
-- one who said the money arrived (the sender can't make a confirmed payment vanish).
create or replace function public.set_settlement_deleted(p_settlement uuid, p_deleted boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare
  s record;
begin
  select * into s from public.settlements
  where id = p_settlement and auth.uid() in (from_user, to_user) and public.is_group_member(group_id);
  if s.id is null then
    raise exception 'payment not found' using errcode = 'P0002';
  end if;
  if p_deleted and s.confirmed_at is not null and auth.uid() <> s.to_user then
    raise exception 'it''s been confirmed; ask the person you paid to remove it, or edit the amount' using errcode = '42501';
  end if;
  update public.settlements
  set deleted_at = case when p_deleted then now() else null end
  where id = p_settlement;
end $$;

create or replace function public.log_settlement_activity()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    insert into public.activity (group_id, actor_id, kind, settlement_id, subject_id, amount_paise)
    values (new.group_id, coalesce(auth.uid(), new.created_by), 'settlement_added', new.id, new.to_user, new.amount_paise);
  elsif old.deleted_at is null and new.deleted_at is not null then
    insert into public.activity (group_id, actor_id, kind, settlement_id, subject_id, amount_paise)
    values (new.group_id, coalesce(auth.uid(), new.created_by), 'settlement_deleted', new.id, new.to_user, new.amount_paise);
  elsif new.deleted_at is null and old.amount_paise <> new.amount_paise then
    insert into public.activity (group_id, actor_id, kind, settlement_id, subject_id, amount_paise)
    values (new.group_id, coalesce(auth.uid(), new.created_by), 'settlement_edited', new.id, new.to_user, new.amount_paise);
  end if;
  return new;
end $$;

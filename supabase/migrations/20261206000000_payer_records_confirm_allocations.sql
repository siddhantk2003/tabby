-- Making mixed settle-up styles safe:
--  1. Only the person who SENT money can record a payment. The receiver can confirm it
--     (or reject it by undoing). No more "Received" / "Mark paid" by others, which could
--     record money that went to someone else, or record the same payment twice.
--  2. A direct lump payment (debtor -> the person they owe) automatically ticks off that
--     debtor's unpaid shares of that person's expenses, oldest first, as far as it covers.

alter table public.settlements
  add column confirmed_at timestamptz,
  add column confirmed_by uuid references public.profiles (id);

-- Which expense shares a lump payment covers. A share is "paid back" when either a
-- per-share payment is linked to it (settlements.expense_id) or a live allocation matches it.
create table public.settlement_allocations (
  settlement_id uuid not null references public.settlements (id) on delete cascade,
  expense_id    uuid not null references public.expenses (id) on delete cascade,
  user_id       uuid not null references public.profiles (id),
  amount_paise  bigint not null check (amount_paise > 0),
  primary key (settlement_id, expense_id, user_id)
);
create index settlement_allocations_expense_idx on public.settlement_allocations (expense_id, user_id);

alter table public.settlement_allocations enable row level security;
create policy "settlement_allocations: members read" on public.settlement_allocations
  for select to authenticated using (
    exists (select 1 from public.settlements s
            where s.id = settlement_id and public.is_group_member(s.group_id))
  );

-- Is this person's share of this expense currently paid back (by either mechanism)?
-- A stale allocation (expense edited: different payer or share) doesn't count.
create or replace function public.share_is_paid(p_expense uuid, p_user uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
      select 1 from public.settlements s
      where s.expense_id = p_expense and s.from_user = p_user and s.deleted_at is null)
    or exists (
      select 1
      from public.settlement_allocations a
      join public.settlements s on s.id = a.settlement_id and s.deleted_at is null
      join public.expenses e on e.id = a.expense_id and e.deleted_at is null
      join public.expense_splits sp on sp.expense_id = e.id and sp.user_id = a.user_id
      where a.expense_id = p_expense and a.user_id = p_user
        and s.to_user = e.paid_by and sp.share_paise = a.amount_paise);
$$;
revoke execute on function public.share_is_paid(uuid, uuid) from public, anon;
grant execute on function public.share_is_paid(uuid, uuid) to authenticated;

-- Record a lump payment. Payer only. Auto-ticks covered expense shares.
create or replace function public.record_settlement(
  p_group uuid, p_from uuid, p_to uuid, p_amount bigint, p_note text default null
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  sid uuid;
  remaining bigint := p_amount;
  r record;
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

  -- Tick off p_from's unpaid shares of p_to's expenses, oldest first, while the amount covers them.
  for r in
    select e.id as expense_id, sp.share_paise
    from public.expenses e
    join public.expense_splits sp on sp.expense_id = e.id and sp.user_id = p_from
    where e.group_id = p_group and e.paid_by = p_to and e.deleted_at is null
      and sp.share_paise > 0
      and not public.share_is_paid(e.id, p_from)
    order by e.spent_at, e.created_at
  loop
    exit when r.share_paise > remaining;
    insert into public.settlement_allocations (settlement_id, expense_id, user_id, amount_paise)
    values (sid, r.expense_id, p_from, r.share_paise);
    remaining := remaining - r.share_paise;
  end loop;

  return sid;
end $$;

-- Mark / unmark one share paid.
--  * paid = true:  only the share owner (they're the one sending money).
--  * paid = false: the share owner (mistake) or the expense payer ("I never got this").
create or replace function public.set_share_paid(p_expense uuid, p_user uuid, p_paid boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  e record;
  share bigint;
begin
  select id, group_id, paid_by into e from public.expenses where id = p_expense and deleted_at is null;
  if e.id is null or not public.is_group_member(e.group_id) then
    raise exception 'expense not found' using errcode = 'P0002';
  end if;
  if p_user = e.paid_by then
    raise exception 'the payer''s own share is already paid' using errcode = '22023';
  end if;
  if p_paid and uid is distinct from p_user then
    raise exception 'only the person who owes this can mark it paid' using errcode = '42501';
  end if;
  if not p_paid and uid not in (p_user, e.paid_by) then
    raise exception 'only they or the person who paid can undo this' using errcode = '42501';
  end if;

  select share_paise into share from public.expense_splits where expense_id = p_expense and user_id = p_user;
  if share is null then
    raise exception 'that person isn''t in this expense' using errcode = '22023';
  end if;

  if p_paid then
    if share = 0 or public.share_is_paid(p_expense, p_user) then return; end if;
    insert into public.settlements (group_id, from_user, to_user, amount_paise, created_by, expense_id)
    values (e.group_id, p_user, e.paid_by, share, uid, p_expense);
  else
    -- Undo a per-share payment. (A tick that came from a lump payment is undone by undoing that payment.)
    update public.settlements set deleted_at = now()
    where expense_id = p_expense and from_user = p_user and deleted_at is null;
  end if;
end $$;

-- The receiver confirms they got the money.
create or replace function public.confirm_settlement(p_settlement uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.settlements
  set confirmed_at = now(), confirmed_by = auth.uid()
  where id = p_settlement and to_user = auth.uid() and deleted_at is null and confirmed_at is null;
  if not found then
    if not exists (select 1 from public.settlements
                   where id = p_settlement and to_user = auth.uid() and deleted_at is null) then
      raise exception 'only the person who received it can confirm' using errcode = '42501';
    end if;
  end if;
end $$;

revoke execute on function public.confirm_settlement(uuid) from public, anon;
grant execute on function public.confirm_settlement(uuid) to authenticated;

alter publication supabase_realtime add table public.settlement_allocations;

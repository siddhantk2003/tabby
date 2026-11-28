-- Per-expense "paid / yet to pay".
-- Marking a share as paid records a real settlement (share owner -> expense payer) linked to
-- that expense, so balances, settle-up and the activity feed stay consistent automatically.
-- A share is "paid" when it belongs to the payer, or a live settlement is linked to it.

alter table public.settlements
  add column expense_id uuid references public.expenses (id) on delete set null;

-- At most one live linked payment per (expense, person).
create unique index settlements_one_per_share
  on public.settlements (expense_id, from_user)
  where expense_id is not null and deleted_at is null;

-- Mark / unmark one person's share of an expense.
-- Allowed: the share owner, the expense payer, or the group owner.
create or replace function public.set_share_paid(p_expense uuid, p_user uuid, p_paid boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  e record;
  share bigint;
  is_owner boolean;
begin
  select id, group_id, paid_by into e from public.expenses where id = p_expense and deleted_at is null;
  if e.id is null or not public.is_group_member(e.group_id) then
    raise exception 'expense not found' using errcode = 'P0002';
  end if;

  select exists (select 1 from public.group_members
                 where group_id = e.group_id and user_id = uid and role = 'owner') into is_owner;
  if uid not in (p_user, e.paid_by) and not is_owner then
    raise exception 'only they, the person who paid, or the group owner can mark this' using errcode = '42501';
  end if;

  if p_user = e.paid_by then
    raise exception 'the payer''s own share is already paid' using errcode = '22023';
  end if;

  select share_paise into share from public.expense_splits where expense_id = p_expense and user_id = p_user;
  if share is null then
    raise exception 'that person isn''t in this expense' using errcode = '22023';
  end if;

  if p_paid then
    if share = 0 then return; end if;
    if exists (select 1 from public.settlements
               where expense_id = p_expense and from_user = p_user and deleted_at is null) then
      return; -- already marked
    end if;
    if not exists (select 1 from public.group_members where group_id = e.group_id and user_id = p_user) then
      raise exception 'they''re no longer in the group' using errcode = '22023';
    end if;
    insert into public.settlements (group_id, from_user, to_user, amount_paise, created_by, expense_id)
    values (e.group_id, p_user, e.paid_by, share, uid, p_expense);
  else
    update public.settlements set deleted_at = now()
    where expense_id = p_expense and from_user = p_user and deleted_at is null;
  end if;
end $$;

revoke execute on function public.set_share_paid(uuid, uuid, boolean) from public, anon;
grant execute on function public.set_share_paid(uuid, uuid, boolean) to authenticated;

-- When an expense changes, linked payments that no longer match (payer changed, person
-- removed, share amount changed) become ordinary payments: the money really moved, so it
-- stays in balances, but that share goes back to "yet to pay".
create or replace function public._unlink_stale_share_payments(p_expense uuid)
returns void language sql security definer set search_path = '' as $$
  update public.settlements s
  set expense_id = null
  where s.expense_id = p_expense
    and s.deleted_at is null
    and not exists (
      select 1
      from public.expenses e
      join public.expense_splits sp on sp.expense_id = e.id
      where e.id = p_expense
        and e.deleted_at is null
        and e.paid_by = s.to_user
        and sp.user_id = s.from_user
        and sp.share_paise = s.amount_paise
    );
$$;
revoke execute on function public._unlink_stale_share_payments(uuid) from public, anon, authenticated;

-- Hook it into edits and deletes (same bodies as before, plus the unlink call).
create or replace function public.update_expense(
  p_expense uuid, p_title text, p_amount bigint, p_paid_by uuid, p_split_type text,
  p_splits jsonb, p_category text, p_spent_at date, p_note text
) returns void language plpgsql security definer set search_path = '' as $$
declare
  gid uuid;
begin
  select group_id into gid from public.expenses where id = p_expense and deleted_at is null;
  if gid is null or not public.is_group_member(gid) then
    raise exception 'expense not found' using errcode = 'P0002';
  end if;
  if not public.can_edit_expense(p_expense) then
    raise exception 'only the person who paid or the group owner can edit this' using errcode = '42501';
  end if;

  update public.expenses
  set title = btrim(p_title), amount_paise = p_amount, paid_by = p_paid_by,
      split_type = p_split_type, category = coalesce(p_category, 'other'),
      spent_at = coalesce(p_spent_at, spent_at), note = nullif(btrim(p_note), '')
  where id = p_expense;

  perform public._write_splits(p_expense, gid, p_amount, p_paid_by, p_splits);
  perform public._unlink_stale_share_payments(p_expense);
end $$;

create or replace function public.set_expense_deleted(p_expense uuid, p_deleted boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare
  gid uuid;
begin
  select group_id into gid from public.expenses where id = p_expense;
  if gid is null or not public.is_group_member(gid) then
    raise exception 'expense not found' using errcode = 'P0002';
  end if;
  if not public.can_edit_expense(p_expense) then
    raise exception 'only the person who paid or the group owner can delete this' using errcode = '42501';
  end if;
  update public.expenses
  set deleted_at = case when p_deleted then now() else null end
  where id = p_expense;
  perform public._unlink_stale_share_payments(p_expense);
end $$;

-- Only the group owner or the person who paid can change an expense
-- (edit, delete/restore, attach/remove receipt). Any member can still add and view expenses.

-- "Who paid" means the payer as currently saved, so an edit that changes the payer
-- is checked against the old payer, and the new payer can edit from then on.
create or replace function public.can_edit_expense(p_expense uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.expenses e
    join public.group_members m on m.group_id = e.group_id and m.user_id = auth.uid()
    where e.id = p_expense
      and (e.paid_by = auth.uid() or m.role = 'owner')
  );
$$;
grant execute on function public.can_edit_expense(uuid) to authenticated;
revoke execute on function public.can_edit_expense(uuid) from public, anon;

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
end $$;

-- add_expense calls this right after creating an expense, so the creator must be allowed
-- too, even when they recorded it on someone else's behalf (paid_by = someone else).
create or replace function public.set_expense_receipt(p_expense uuid, p_path text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  gid uuid;
  creator uuid;
  current_path text;
begin
  select group_id, created_by, receipt_path into gid, creator, current_path
  from public.expenses where id = p_expense and deleted_at is null;
  if gid is null or not public.is_group_member(gid) then
    raise exception 'expense not found' using errcode = 'P0002';
  end if;
  if p_path is not distinct from current_path then
    return; -- nothing to change
  end if;
  -- Allowed: owner/payer, or the creator attaching the first receipt.
  if not public.can_edit_expense(p_expense)
     and not (creator = auth.uid() and current_path is null and p_path is not null) then
    raise exception 'only the person who paid or the group owner can change the receipt' using errcode = '42501';
  end if;
  if p_path is not null and public.receipt_group(p_path) is distinct from gid then
    raise exception 'receipt must belong to this group' using errcode = '22023';
  end if;
  update public.expenses set receipt_path = p_path where id = p_expense;
end $$;

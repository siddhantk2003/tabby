-- Editing an expense that includes someone who has since left the group.
-- _write_splits only accepts current members, so any edit used to fail. Now: if the money
-- doesn't change (same amount, payer and shares), skip rewriting the splits, so title,
-- category, date and note can still be fixed. Changing the money still requires everyone
-- in the split to be a member (a former member's share can't be moved onto others).

create or replace function public.update_expense(
  p_expense uuid, p_title text, p_amount bigint, p_paid_by uuid, p_split_type text,
  p_splits jsonb, p_category text, p_spent_at date, p_note text
) returns void language plpgsql security definer set search_path = '' as $$
declare
  e record;
  money_unchanged boolean;
begin
  select * into e from public.expenses where id = p_expense and deleted_at is null;
  if e.id is null or not public.is_group_member(e.group_id) then
    raise exception 'expense not found' using errcode = 'P0002';
  end if;
  if not public.can_edit_expense(p_expense) then
    raise exception 'only the person who paid or the group owner can edit this' using errcode = '42501';
  end if;

  select e.amount_paise = p_amount and e.paid_by = p_paid_by and e.split_type = p_split_type
     and (select coalesce(jsonb_agg(jsonb_build_array(user_id, share_paise) order by user_id), '[]')
          from public.expense_splits where expense_id = p_expense)
       = (select coalesce(jsonb_agg(jsonb_build_array((s ->> 'user_id')::uuid, (s ->> 'share_paise')::bigint)
                                    order by (s ->> 'user_id')::uuid), '[]')
          from jsonb_array_elements(p_splits) s)
    into money_unchanged;

  update public.expenses
  set title = btrim(p_title), amount_paise = p_amount, paid_by = p_paid_by,
      split_type = p_split_type, category = coalesce(p_category, 'other'),
      spent_at = coalesce(p_spent_at, spent_at), note = nullif(btrim(p_note), '')
  where id = p_expense;

  if not money_unchanged then
    perform public._write_splits(p_expense, e.group_id, p_amount, p_paid_by, p_splits);
    perform public._unlink_stale_share_payments(p_expense);
  end if;
end $$;

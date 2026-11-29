-- Offline mode: an expense saved on a phone without signal is sent later, possibly more than
-- once (the signal can drop after the server saved it but before the phone heard back).
-- The phone gives every new expense its own id (client_id); a repeat send returns the
-- expense that already exists instead of creating a duplicate.

alter table public.expenses add column client_id uuid;
create unique index expenses_client_id_key on public.expenses (created_by, client_id) where client_id is not null;

drop function public.add_expense(uuid, text, bigint, uuid, text, jsonb, text, date, text);

create function public.add_expense(
  p_group uuid, p_title text, p_amount bigint, p_paid_by uuid, p_split_type text,
  p_splits jsonb, p_category text default 'other', p_spent_at date default current_date,
  p_note text default null, p_client_id uuid default null
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  eid uuid;
begin
  if not public.is_group_member(p_group) then
    raise exception 'not a member of this group' using errcode = '42501';
  end if;

  if p_client_id is not null then
    select id into eid from public.expenses where created_by = auth.uid() and client_id = p_client_id;
    if eid is not null then
      return eid; -- already saved by an earlier attempt
    end if;
  end if;

  begin
    insert into public.expenses
      (group_id, title, amount_paise, paid_by, split_type, category, spent_at, note, created_by, client_id)
    values
      (p_group, btrim(p_title), p_amount, p_paid_by, p_split_type, coalesce(p_category, 'other'),
       coalesce(p_spent_at, current_date), nullif(btrim(p_note), ''), auth.uid(), p_client_id)
    returning id into eid;
  exception when unique_violation then
    -- Two copies raced each other; the other one won.
    select id into eid from public.expenses where created_by = auth.uid() and client_id = p_client_id;
    return eid;
  end;

  perform public._write_splits(eid, p_group, p_amount, p_paid_by, p_splits);
  return eid;
end $$;

revoke execute on function public.add_expense(uuid, text, bigint, uuid, text, jsonb, text, date, text, uuid) from public, anon;
grant execute on function public.add_expense(uuid, text, bigint, uuid, text, jsonb, text, date, text, uuid) to authenticated;

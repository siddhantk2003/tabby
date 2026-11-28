-- Milestone 3: expenses and their splits.
-- The client computes splits with lib/split.ts; the database re-checks every invariant,
-- so a buggy or malicious client still can't write an expense that doesn't add up.

create table public.expenses (
  id            uuid primary key default gen_random_uuid(),
  group_id      uuid not null references public.groups (id) on delete cascade,
  title         text not null check (char_length(btrim(title)) between 1 and 80),
  amount_paise  bigint not null check (amount_paise > 0 and amount_paise <= 100000000000),
  paid_by       uuid not null references public.profiles (id),
  split_type    text not null check (split_type in ('equal', 'exact', 'percent', 'shares')),
  category      text not null default 'other'
                check (category in ('food', 'stay', 'travel', 'drinks', 'shopping', 'activities', 'groceries', 'other')),
  spent_at      date not null default current_date,
  note          text check (char_length(note) <= 500),
  created_by    uuid not null references public.profiles (id),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  deleted_at    timestamptz
);
create index expenses_group_idx on public.expenses (group_id, spent_at desc, created_at desc)
  where deleted_at is null;

create table public.expense_splits (
  expense_id   uuid not null references public.expenses (id) on delete cascade,
  user_id      uuid not null references public.profiles (id),
  share_paise  bigint not null check (share_paise >= 0),
  -- What the user typed, so the edit form can show it again:
  -- percent = basis points (3333 = 33.33%), shares = share count, exact = paise, equal = null.
  weight       bigint check (weight is null or weight >= 0),
  primary key (expense_id, user_id)
);
create index expense_splits_user_idx on public.expense_splits (user_id);

alter table public.expenses enable row level security;
alter table public.expense_splits enable row level security;

create policy "expenses: members read" on public.expenses
  for select to authenticated using (public.is_group_member(group_id));

create policy "expense_splits: members read" on public.expense_splits
  for select to authenticated using (
    exists (select 1 from public.expenses e
            where e.id = expense_id and public.is_group_member(e.group_id))
  );

create trigger expenses_touch before update on public.expenses
  for each row execute function public.touch_updated_at();

-- Shared validation + split writing for add/update.
-- p_splits: [{"user_id": uuid, "share_paise": int, "weight": int|null}, ...]
create or replace function public._write_splits(
  p_expense uuid, p_group uuid, p_amount bigint, p_paid_by uuid, p_splits jsonb
) returns void language plpgsql security definer set search_path = '' as $$
declare
  total bigint;
  n int;
  n_distinct int;
  n_outsiders int;
begin
  if jsonb_typeof(p_splits) is distinct from 'array' or jsonb_array_length(p_splits) = 0 then
    raise exception 'pick at least one person' using errcode = '22023';
  end if;

  if not exists (select 1 from public.group_members where group_id = p_group and user_id = p_paid_by) then
    raise exception 'payer is not in this group' using errcode = '22023';
  end if;

  select count(*), count(distinct (s ->> 'user_id')::uuid),
         coalesce(sum((s ->> 'share_paise')::bigint), 0),
         count(*) filter (where not exists (
           select 1 from public.group_members m
           where m.group_id = p_group and m.user_id = (s ->> 'user_id')::uuid))
    into n, n_distinct, total, n_outsiders
  from jsonb_array_elements(p_splits) s;

  if n <> n_distinct then raise exception 'someone is listed twice' using errcode = '22023'; end if;
  if n_outsiders > 0 then raise exception 'everyone in the split must be in the group' using errcode = '22023'; end if;
  if total <> p_amount then
    raise exception 'splits add up to % paise, expected %', total, p_amount using errcode = '22023';
  end if;

  delete from public.expense_splits where expense_id = p_expense;
  insert into public.expense_splits (expense_id, user_id, share_paise, weight)
  select p_expense, (s ->> 'user_id')::uuid, (s ->> 'share_paise')::bigint, (s ->> 'weight')::bigint
  from jsonb_array_elements(p_splits) s;
end $$;

create or replace function public.add_expense(
  p_group uuid, p_title text, p_amount bigint, p_paid_by uuid, p_split_type text,
  p_splits jsonb, p_category text default 'other', p_spent_at date default current_date,
  p_note text default null
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  eid uuid;
begin
  if not public.is_group_member(p_group) then
    raise exception 'not a member of this group' using errcode = '42501';
  end if;

  insert into public.expenses
    (group_id, title, amount_paise, paid_by, split_type, category, spent_at, note, created_by)
  values
    (p_group, btrim(p_title), p_amount, p_paid_by, p_split_type, coalesce(p_category, 'other'),
     coalesce(p_spent_at, current_date), nullif(btrim(p_note), ''), auth.uid())
  returning id into eid;

  perform public._write_splits(eid, p_group, p_amount, p_paid_by, p_splits);
  return eid;
end $$;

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

  update public.expenses
  set title = btrim(p_title), amount_paise = p_amount, paid_by = p_paid_by,
      split_type = p_split_type, category = coalesce(p_category, 'other'),
      spent_at = coalesce(p_spent_at, spent_at), note = nullif(btrim(p_note), '')
  where id = p_expense;

  perform public._write_splits(p_expense, gid, p_amount, p_paid_by, p_splits);
end $$;

-- Soft delete / undo. Any member can do either (same as Splitwise).
create or replace function public.set_expense_deleted(p_expense uuid, p_deleted boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare
  gid uuid;
begin
  select group_id into gid from public.expenses where id = p_expense;
  if gid is null or not public.is_group_member(gid) then
    raise exception 'expense not found' using errcode = 'P0002';
  end if;
  update public.expenses
  set deleted_at = case when p_deleted then now() else null end
  where id = p_expense;
end $$;

revoke execute on function public._write_splits(uuid, uuid, bigint, uuid, jsonb) from public, anon, authenticated;
revoke execute on function
  public.add_expense(uuid, text, bigint, uuid, text, jsonb, text, date, text),
  public.update_expense(uuid, text, bigint, uuid, text, jsonb, text, date, text),
  public.set_expense_deleted(uuid, boolean)
  from public, anon;
grant execute on function
  public.add_expense(uuid, text, bigint, uuid, text, jsonb, text, date, text),
  public.update_expense(uuid, text, bigint, uuid, text, jsonb, text, date, text),
  public.set_expense_deleted(uuid, boolean)
  to authenticated;

alter publication supabase_realtime add table public.expenses;

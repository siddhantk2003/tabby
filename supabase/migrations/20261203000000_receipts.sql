-- Milestone 6: receipt photos on expenses.
-- Files live in a private bucket at  <group_id>/<random>.<ext>  so access can be checked
-- from the first folder of the path. Only group members can upload, view or delete them.

alter table public.expenses add column receipt_path text
  check (receipt_path is null or receipt_path ~ '^[0-9a-f-]{36}/[A-Za-z0-9_-]{8,64}\.(jpg|jpeg|png|webp|heic)$');

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('receipts', 'receipts', false, 5242880,
        array['image/jpeg', 'image/png', 'image/webp', 'image/heic'])
on conflict (id) do nothing;

-- First folder of the object name is the group id.
create or replace function public.receipt_group(object_name text)
returns uuid language sql immutable set search_path = '' as $$
  select case when split_part(object_name, '/', 1) ~ '^[0-9a-f-]{36}$'
              then split_part(object_name, '/', 1)::uuid end;
$$;

create policy "receipts: members read" on storage.objects
  for select to authenticated
  using (bucket_id = 'receipts' and public.is_group_member(public.receipt_group(name)));

create policy "receipts: members upload" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'receipts' and public.is_group_member(public.receipt_group(name)));

create policy "receipts: members delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'receipts' and public.is_group_member(public.receipt_group(name)));

-- Attach / remove a receipt. The file must be in this expense's group folder.
create or replace function public.set_expense_receipt(p_expense uuid, p_path text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  gid uuid;
begin
  select group_id into gid from public.expenses where id = p_expense and deleted_at is null;
  if gid is null or not public.is_group_member(gid) then
    raise exception 'expense not found' using errcode = 'P0002';
  end if;
  if p_path is not null and public.receipt_group(p_path) is distinct from gid then
    raise exception 'receipt must belong to this group' using errcode = '22023';
  end if;
  update public.expenses set receipt_path = p_path where id = p_expense;
end $$;

revoke execute on function public.set_expense_receipt(uuid, text) from public, anon;
grant execute on function public.set_expense_receipt(uuid, text) to authenticated;

-- Attaching a receipt right after adding an expense shouldn't log a second "edited" event.
-- Same as milestone 5's trigger, plus: ignore updates where only receipt_path changed.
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
    return new;
  elsif old.receipt_path is distinct from new.receipt_path
        and (old.title, old.amount_paise, old.paid_by, old.split_type, old.category, old.spent_at, old.note)
            is not distinct from
            (new.title, new.amount_paise, new.paid_by, new.split_type, new.category, new.spent_at, new.note) then
    return new;
  else
    k := 'expense_edited';
  end if;
  insert into public.activity (group_id, actor_id, kind, expense_id, subject_id, title, amount_paise)
  values (new.group_id, coalesce(auth.uid(), new.created_by), k, new.id, new.paid_by, new.title, new.amount_paise);
  return new;
end $$;

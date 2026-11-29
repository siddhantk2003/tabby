-- Receipt photos are uploaded before the expense is saved. If the user then abandons the
-- form (or replaces/removes a receipt), the file stays in storage with nothing pointing at it.
-- This lists those files so a daily job can delete them through the Storage API (deleting
-- storage.objects rows directly would leave the actual files behind).
--
-- Kept: anything referenced by an expense, including soft-deleted ones (they can be restored),
-- and anything younger than a day (someone may still be filling in the form).
create or replace function public.orphan_receipts(p_limit int default 500)
returns table (name text)
language sql stable security definer set search_path = '' as $$
  select o.name
  from storage.objects o
  where o.bucket_id = 'receipts'
    and o.created_at < now() - interval '1 day'
    and not exists (select 1 from public.expenses e where e.receipt_path = o.name)
  order by o.created_at
  limit p_limit;
$$;

-- Only the server (service role) may call it.
revoke execute on function public.orphan_receipts(int) from public, anon, authenticated;
grant execute on function public.orphan_receipts(int) to service_role;

-- Milestone 4: derived balances (never stored) + leaving a group.
-- Views use security_invoker so the caller's RLS on expenses/splits applies.

-- Net per member per group: what they paid minus what they owe.
-- Positive = the group owes them; negative = they owe the group.
-- (Milestone 5 adds settlements to this.)
create or replace view public.group_balances
with (security_invoker = true) as
select
  m.group_id,
  m.user_id,
  coalesce(p.paid, 0) - coalesce(o.owed, 0) as net_paise
from public.group_members m
left join (
  select group_id, paid_by as user_id, sum(amount_paise)::bigint as paid
  from public.expenses
  where deleted_at is null
  group by group_id, paid_by
) p on p.group_id = m.group_id and p.user_id = m.user_id
left join (
  select e.group_id, s.user_id, sum(s.share_paise)::bigint as owed
  from public.expense_splits s
  join public.expenses e on e.id = s.expense_id
  where e.deleted_at is null
  group by e.group_id, s.user_id
) o on o.group_id = m.group_id and o.user_id = m.user_id;

grant select on public.group_balances to authenticated;

-- The three cards on the Overview, for the signed-in user.
create or replace function public.my_balance_summary()
returns table (owed_to_me bigint, i_owe bigint, net bigint)
language sql stable security invoker set search_path = '' as $$
  select
    coalesce(sum(net_paise) filter (where net_paise > 0), 0)::bigint,
    coalesce(-sum(net_paise) filter (where net_paise < 0), 0)::bigint,
    coalesce(sum(net_paise), 0)::bigint
  from public.group_balances b
  join public.groups g on g.id = b.group_id and g.archived_at is null
  where b.user_id = auth.uid();
$$;

-- Leave a group. Only allowed when you're settled up in it.
-- If the owner leaves, the longest-standing member becomes owner.
-- If the last member leaves, the group is archived.
create or replace function public.leave_group(p_group uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  my_role text;
  my_net bigint;
  next_owner uuid;
begin
  select role into my_role from public.group_members where group_id = p_group and user_id = uid;
  if my_role is null then raise exception 'not a member' using errcode = '42501'; end if;

  -- Compute the caller's net directly (the view runs as invoker; we're definer here).
  select coalesce((select sum(amount_paise) from public.expenses
                   where group_id = p_group and paid_by = uid and deleted_at is null), 0)
       - coalesce((select sum(s.share_paise) from public.expense_splits s
                   join public.expenses e on e.id = s.expense_id
                   where e.group_id = p_group and s.user_id = uid and e.deleted_at is null), 0)
    into my_net;
  if my_net <> 0 then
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

revoke execute on function public.my_balance_summary(), public.leave_group(uuid) from public, anon;
grant execute on function public.my_balance_summary(), public.leave_group(uuid) to authenticated;

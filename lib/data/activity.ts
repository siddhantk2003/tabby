import type { ActivityItem } from "@/lib/activity-text";
import { createClient } from "@/lib/supabase/server";

type Raw = {
  id: string; kind: ActivityItem["kind"]; actor_id: string | null; title: string | null;
  amount_paise: number | null; group_id: string; expense_id: string | null; created_at: string;
  actor: { name: string } | null;
  subject_id: string | null;
  subject: { name: string } | null;
  groups: { name: string } | null;
  settlement: { from_user: string; to_user: string; payer: { name: string } | null; payee: { name: string } | null } | null;
};

/** Newest activity across my groups (RLS limits rows), or one group if given. */
export async function listActivity(opts: { groupId?: string; limit?: number } = {}): Promise<ActivityItem[]> {
  const supabase = await createClient();
  let q = supabase
    .from("activity")
    .select(
      `id, kind, actor_id, title, amount_paise, group_id, expense_id, created_at,
       actor:profiles!activity_actor_id_fkey(name),
       subject_id, subject:profiles!activity_subject_id_fkey(name),
       groups(name),
       settlement:settlements(from_user, to_user,
         payer:profiles!settlements_from_user_fkey(name),
         payee:profiles!settlements_to_user_fkey(name))`,
    )
    .order("created_at", { ascending: false })
    .limit(opts.limit ?? 30);
  if (opts.groupId) q = q.eq("group_id", opts.groupId);
  const { data, error } = await q;
  if (error) throw error;

  return (data as unknown as Raw[]).map((r) => ({
    id: r.id,
    kind: r.kind,
    actorId: r.actor_id,
    actorName: r.actor?.name ?? null,
    title: r.title,
    amountPaise: r.amount_paise,
    payerId: r.settlement?.from_user ?? null,
    payerName: r.settlement?.payer?.name ?? null,
    payeeId: r.settlement?.to_user ?? null,
    payeeName: r.settlement?.payee?.name ?? null,
    subjectId: r.subject_id,
    subjectName: r.subject?.name ?? null,
    groupId: r.group_id,
    groupName: r.groups?.name ?? "",
    expenseId: r.expense_id,
    createdAt: r.created_at,
  }));
}

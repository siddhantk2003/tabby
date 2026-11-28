import { createClient } from "@/lib/supabase/server";
import type { SplitType } from "@/lib/split";

export type ExpenseRow = {
  id: string;
  title: string;
  amountPaise: number;
  paidBy: string;
  paidByName: string;
  category: string;
  spentAt: string;
  splitType: SplitType;
  note: string | null;
  receiptPath: string | null;
  splits: { userId: string; sharePaise: number; weight: number | null }[];
};

const SELECT =
  "id, title, amount_paise, paid_by, category, spent_at, split_type, note, receipt_path, payer:profiles!expenses_paid_by_fkey(name), expense_splits(user_id, share_paise, weight)";

type Raw = {
  id: string; title: string; amount_paise: number; paid_by: string; category: string;
  spent_at: string; split_type: string; note: string | null; receipt_path: string | null;
  payer: { name: string } | null;
  expense_splits: { user_id: string; share_paise: number; weight: number | null }[];
};

function toRow(e: Raw): ExpenseRow {
  return {
    id: e.id,
    title: e.title,
    amountPaise: e.amount_paise,
    paidBy: e.paid_by,
    paidByName: e.payer?.name ?? "Someone",
    category: e.category,
    spentAt: e.spent_at,
    splitType: e.split_type as SplitType,
    note: e.note,
    receiptPath: e.receipt_path,
    splits: e.expense_splits.map((s) => ({ userId: s.user_id, sharePaise: s.share_paise, weight: s.weight })),
  };
}

export async function listGroupExpenses(groupId: string): Promise<ExpenseRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("expenses")
    .select(SELECT)
    .eq("group_id", groupId)
    .is("deleted_at", null)
    .order("spent_at", { ascending: false })
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data as unknown as Raw[]).map(toRow);
}

export async function getExpense(id: string): Promise<(ExpenseRow & { groupId: string }) | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("expenses")
    .select(`${SELECT}, group_id`)
    .eq("id", id)
    .is("deleted_at", null)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const raw = data as unknown as Raw & { group_id: string };
  return { ...toRow(raw), groupId: raw.group_id };
}

/** What this expense means for `me`: positive = others owe me, negative = I owe. */
export function myDelta(e: ExpenseRow, me: string): number {
  const myShare = e.splits.find((s) => s.userId === me)?.sharePaise ?? 0;
  return (e.paidBy === me ? e.amountPaise : 0) - myShare;
}

export type RecentExpense = ExpenseRow & { groupId: string; groupName: string };

/** Latest expenses across all my groups since `sinceDate` (YYYY-MM-DD). */
export async function listRecentExpenses(sinceDate: string, limit = 8): Promise<RecentExpense[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("expenses")
    .select(`${SELECT}, group_id, groups!inner(name, archived_at)`)
    .is("deleted_at", null)
    .is("groups.archived_at", null)
    .gte("spent_at", sinceDate)
    .order("spent_at", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data as unknown as (Raw & { group_id: string; groups: { name: string } })[]).map((e) => ({
    ...toRow(e),
    groupId: e.group_id,
    groupName: e.groups.name,
  }));
}

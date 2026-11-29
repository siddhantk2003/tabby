import { createClient } from "@/lib/supabase/server";

export type SettlementRow = {
  id: string;
  fromUser: string;
  toUser: string;
  amountPaise: number;
  note: string | null;
  createdAt: string;
  confirmed: boolean;
  /** Paid back one person's share of one expense (fixed by undo + re-mark, not by editing). */
  perExpense: boolean;
};

export async function listGroupSettlements(groupId: string, limit = 20): Promise<SettlementRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("settlements")
    .select("id, from_user, to_user, amount_paise, note, created_at, confirmed_at, expense_id")
    .eq("group_id", groupId)
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data.map((s) => ({
    id: s.id,
    fromUser: s.from_user,
    toUser: s.to_user,
    amountPaise: s.amount_paise,
    note: s.note,
    createdAt: s.created_at,
    confirmed: s.confirmed_at !== null,
    perExpense: s.expense_id !== null,
  }));
}

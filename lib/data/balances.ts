import { createClient } from "@/lib/supabase/server";

export type BalanceSummary = { owedToMe: number; iOwe: number; net: number };

export async function getMySummary(): Promise<BalanceSummary> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("my_balance_summary").single();
  if (error) throw error;
  return { owedToMe: data.owed_to_me, iOwe: data.i_owe, net: data.net };
}

/** Everyone's net in one group, biggest creditor first. */
export async function getGroupBalances(groupId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("group_balances")
    .select("user_id, net_paise")
    .eq("group_id", groupId);
  if (error) throw error;
  return data
    .map((r) => ({ userId: r.user_id!, netPaise: r.net_paise ?? 0 }))
    .sort((a, b) => b.netPaise - a.netPaise);
}

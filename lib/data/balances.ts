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

/** Every member's net in every group I'm in (RLS limits rows), grouped by group. */
export async function getAllMyGroupNets() {
  const supabase = await createClient();
  const { data, error } = await supabase.from("group_balances").select("group_id, user_id, net_paise");
  if (error) throw error;
  const byGroup = new Map<string, { userId: string; netPaise: number }[]>();
  for (const r of data) {
    const list = byGroup.get(r.group_id!) ?? [];
    list.push({ userId: r.user_id!, netPaise: r.net_paise ?? 0 });
    byGroup.set(r.group_id!, list);
  }
  return [...byGroup.entries()].map(([groupId, nets]) => ({ groupId, nets }));
}

import { createClient } from "@/lib/supabase/server";

export type GroupSummary = {
  id: string;
  name: string;
  icon: string;
  memberCount: number;
  memberNames: string[];
  /** My net in this group: + owed to me, – I owe. */
  myNet: number;
};

/** Groups the current user belongs to (RLS limits rows), newest first, with my net in each. */
export async function listMyGroups(): Promise<GroupSummary[]> {
  const supabase = await createClient();
  const [{ data: auth }, groups] = await Promise.all([
    supabase.auth.getClaims(),
    supabase
      .from("groups")
      .select("id, name, icon, created_at, group_members(profiles(name))")
      .is("archived_at", null)
      .order("created_at", { ascending: false }),
  ]);
  if (groups.error) throw groups.error;

  const userId = auth?.claims.sub;
  const nets = userId
    ? await supabase.from("group_balances").select("group_id, net_paise").eq("user_id", userId)
    : { data: [], error: null };
  if (nets.error) throw nets.error;
  const netOf = new Map(nets.data.map((r) => [r.group_id, r.net_paise ?? 0]));

  return groups.data.map((g) => {
    const names = g.group_members.map((m) => m.profiles?.name ?? "?");
    return {
      id: g.id,
      name: g.name,
      icon: g.icon,
      memberCount: names.length,
      memberNames: names,
      myNet: netOf.get(g.id) ?? 0,
    };
  });
}

export async function getGroup(id: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("groups")
    .select(
      "id, name, icon, invite_code, created_at, group_members(role, joined_at, user_id, profiles(name, avatar_url, upi_id))",
    )
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const members = [...data.group_members].sort((a, b) =>
    a.role === b.role ? a.joined_at.localeCompare(b.joined_at) : a.role === "owner" ? -1 : 1,
  );
  return { ...data, group_members: members };
}

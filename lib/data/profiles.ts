import { createClient } from "@/lib/supabase/server";

/**
 * Names for these people, including ones who have since left the group (RLS allows anyone
 * who appears in my groups' history). Missing ids are simply absent from the map.
 */
export async function getNames(ids: string[]): Promise<Map<string, string>> {
  const unique = [...new Set(ids)];
  if (unique.length === 0) return new Map();
  const supabase = await createClient();
  const { data } = await supabase.from("profiles").select("id, name").in("id", unique);
  return new Map((data ?? []).map((p) => [p.id, p.name]));
}

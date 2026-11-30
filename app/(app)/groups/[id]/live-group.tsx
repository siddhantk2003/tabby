"use client";

import { useLiveRefresh } from "@/lib/use-live-refresh";

/** Refreshes the page when members join or expenses change in this group. */
export function LiveGroup({ groupId }: { groupId: string }) {
  useLiveRefresh(`group:${groupId}`, (supabase, refresh) =>
    supabase
      .channel(`group:${groupId}`)
      .on("postgres_changes",
        { event: "*", schema: "public", table: "group_members", filter: `group_id=eq.${groupId}` }, refresh)
      .on("postgres_changes",
        { event: "*", schema: "public", table: "expenses", filter: `group_id=eq.${groupId}` }, refresh)
      .on("postgres_changes",
        { event: "*", schema: "public", table: "settlements", filter: `group_id=eq.${groupId}` }, refresh),
  );
  return null;
}

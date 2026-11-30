"use client";

import { useLiveRefresh } from "@/lib/use-live-refresh";

/**
 * Refresh when anything happens in my groups. Every change (expense, payment, join/leave)
 * writes an activity row, so one subscription covers it all. RLS limits events to my groups.
 */
export function LiveOverview() {
  useLiveRefresh("my-activity", (supabase, refresh) =>
    supabase
      .channel("my-activity")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "activity" }, refresh),
  );
  return null;
}

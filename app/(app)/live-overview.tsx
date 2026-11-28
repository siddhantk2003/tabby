"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { subscribeAuthed } from "@/lib/supabase/realtime";

/**
 * Refresh when anything happens in my groups. Every change (expense, payment, join/leave)
 * writes an activity row, so one subscription covers it all. RLS limits events to my groups.
 */
export function LiveOverview() {
  const router = useRouter();
  useEffect(
    () =>
      subscribeAuthed((supabase) =>
        supabase
          .channel("my-activity")
          .on("postgres_changes", { event: "INSERT", schema: "public", table: "activity" }, () => router.refresh()),
      ),
    [router],
  );
  return null;
}

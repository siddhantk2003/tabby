"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { debounce, subscribeAuthed } from "@/lib/supabase/realtime";

/**
 * Refresh when anything happens in my groups. Every change (expense, payment, join/leave)
 * writes an activity row, so one subscription covers it all. RLS limits events to my groups.
 */
export function LiveOverview() {
  const router = useRouter();
  useEffect(() => {
    const refresh = debounce(() => router.refresh());
    const unsubscribe = subscribeAuthed((supabase) =>
      supabase
        .channel("my-activity")
        .on("postgres_changes", { event: "INSERT", schema: "public", table: "activity" }, refresh),
    );
    return () => {
      refresh.cancel();
      unsubscribe();
    };
  }, [router]);
  return null;
}

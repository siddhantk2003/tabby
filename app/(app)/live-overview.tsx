"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { subscribeAuthed } from "@/lib/supabase/realtime";

/**
 * Refresh the Overview when any expense in my groups changes.
 * No filter needed: RLS only delivers events for groups I'm in.
 */
export function LiveOverview() {
  const router = useRouter();
  useEffect(
    () =>
      subscribeAuthed((supabase) =>
        supabase
          .channel("overview")
          .on("postgres_changes", { event: "*", schema: "public", table: "expenses" }, () => router.refresh())
          .on("postgres_changes", { event: "*", schema: "public", table: "group_members" }, () => router.refresh()),
      ),
    [router],
  );
  return null;
}

"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { subscribeAuthed } from "@/lib/supabase/realtime";

/** Refreshes the page when members join or expenses change in this group. */
export function LiveGroup({ groupId }: { groupId: string }) {
  const router = useRouter();
  useEffect(
    () =>
      subscribeAuthed((supabase) =>
        supabase
          .channel(`group:${groupId}`)
          .on("postgres_changes",
            { event: "*", schema: "public", table: "group_members", filter: `group_id=eq.${groupId}` },
            () => router.refresh())
          .on("postgres_changes",
            { event: "*", schema: "public", table: "expenses", filter: `group_id=eq.${groupId}` },
            () => router.refresh())
          .on("postgres_changes",
            { event: "*", schema: "public", table: "settlements", filter: `group_id=eq.${groupId}` },
            () => router.refresh()),
      ),
    [groupId, router],
  );
  return null;
}

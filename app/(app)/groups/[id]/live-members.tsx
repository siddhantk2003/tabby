"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { subscribeAuthed } from "@/lib/supabase/realtime";

/** Refreshes the page when someone joins this group. */
export function LiveMembers({ groupId }: { groupId: string }) {
  const router = useRouter();
  useEffect(
    () =>
      subscribeAuthed((supabase) =>
        supabase
          .channel(`group-members:${groupId}`)
          .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "group_members", filter: `group_id=eq.${groupId}` },
            () => router.refresh(),
          ),
      ),
    [groupId, router],
  );
  return null;
}

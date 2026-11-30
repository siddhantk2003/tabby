"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { debounce, subscribeAuthed } from "@/lib/supabase/realtime";
import type { createClient } from "@/lib/supabase/client";

/**
 * Keep a server-rendered page live: re-render it when `build`'s channel reports a change, and
 * also whenever the page could have missed one. Phones pause the live connection while the app
 * is in the background (e.g. while you share the invite link on WhatsApp), and missed events
 * are never replayed, so we also refresh on coming back to the app, back online, or after the
 * connection rejoins.
 *
 * `build` gets the client and the refresh callback; it must not change between renders except
 * through `key`.
 */
export function useLiveRefresh(
  key: string,
  build: (supabase: ReturnType<typeof createClient>, refresh: () => void) => RealtimeChannel,
) {
  const router = useRouter();
  useEffect(() => {
    const refresh = debounce(() => {
      if (navigator.onLine) router.refresh();
    });
    const unsubscribe = subscribeAuthed((supabase) => build(supabase, refresh), refresh);
    const onVisible = () => document.visibilityState === "visible" && refresh();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", refresh);
    return () => {
      refresh.cancel();
      unsubscribe();
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", refresh);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` identifies `build`
  }, [key, router]);
}

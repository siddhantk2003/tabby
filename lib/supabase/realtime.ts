import type { RealtimeChannel } from "@supabase/supabase-js";
import { createClient } from "./client";

type Client = ReturnType<typeof createClient>;

/**
 * Subscribe to a channel *as the signed-in user*. Without setAuth first, the socket
 * connects as `anon` and RLS silently filters out every change event.
 */
export function subscribeAuthed(
  build: (supabase: Client) => RealtimeChannel,
): () => void {
  const supabase = createClient();
  let channel: RealtimeChannel | null = null;
  let cancelled = false;

  supabase.auth.getSession().then(async ({ data }) => {
    if (cancelled) return;
    if (data.session) await supabase.realtime.setAuth(data.session.access_token);
    if (cancelled) return;
    channel = build(supabase).subscribe();
  });

  return () => {
    cancelled = true;
    if (channel) supabase.removeChannel(channel);
  };
}

/**
 * Collapse a burst of change events (one per row, e.g. "Pay all") into one call, so the page
 * re-renders once instead of once per row.
 */
export function debounce(fn: () => void, ms = 300): (() => void) & { cancel: () => void } {
  let t: ReturnType<typeof setTimeout> | undefined;
  const run = () => {
    clearTimeout(t);
    t = setTimeout(fn, ms);
  };
  return Object.assign(run, { cancel: () => clearTimeout(t) });
}

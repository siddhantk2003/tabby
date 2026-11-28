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

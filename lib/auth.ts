import { redirect } from "next/navigation";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

/** Current user + profile for server components. Redirects to /login if signed out. */
export const requireProfile = cache(async () => {
  const supabase = await createClient();
  // Verified locally from the login token (see lib/supabase/middleware.ts), no Auth round trip.
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims.sub) redirect("/login");
  const user = { id: data.claims.sub, email: data.claims.email as string | undefined };

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, name, avatar_url, upi_id")
    .eq("id", user.id)
    .single();

  return {
    user,
    profile: profile ?? { id: user.id, name: user.email ?? "You", avatar_url: null, upi_id: null },
  };
});

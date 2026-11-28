import { redirect } from "next/navigation";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

/** Current user + profile for server components. Redirects to /login if signed out. */
export const requireProfile = cache(async () => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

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

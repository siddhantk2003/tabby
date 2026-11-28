"use server";

import { revalidatePath } from "next/cache";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export type ProfileState = { error?: string; saved?: boolean };

const UPI_RE = /^[A-Za-z0-9._-]{2,64}@[A-Za-z]{2,64}$/;

export async function saveProfile(_: ProfileState, form: FormData): Promise<ProfileState> {
  const { user } = await requireProfile();
  const name = String(form.get("name") ?? "").trim();
  const upi = String(form.get("upi_id") ?? "").trim();

  if (!name || name.length > 60) return { error: "Your name should be 1–60 characters." };
  if (upi && !UPI_RE.test(upi)) return { error: "That doesn't look like a UPI ID (e.g. name@okaxis)." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({ name, upi_id: upi || null })
    .eq("id", user.id);
  if (error) return { error: "Couldn't save. Try again." };

  revalidatePath("/", "layout");
  return { saved: true };
}

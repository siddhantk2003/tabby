"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type FormState = { error?: string };

export async function createGroup(_: FormState, form: FormData): Promise<FormState> {
  const name = String(form.get("name") ?? "").trim();
  const icon = String(form.get("icon") ?? "🎒");
  if (!name) return { error: "Give your group a name." };
  if (name.length > 50) return { error: "Keep the name under 50 characters." };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_group", { p_name: name, p_icon: icon });
  if (error) return { error: "Couldn't create the group. Try again." };

  revalidatePath("/", "layout");
  redirect(`/groups/${data}`);
}

export async function joinGroup(code: string) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("join_group", { p_code: code });
  if (error) redirect(`/join/${encodeURIComponent(code)}?error=1`);
  revalidatePath("/", "layout");
  redirect(`/groups/${data}`);
}

export async function regenerateInvite(groupId: string) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("regenerate_invite", { p_group: groupId });
  if (error) return { error: error.message };
  revalidatePath(`/groups/${groupId}`);
  return {};
}

export async function leaveGroup(groupId: string): Promise<{ error: string } | void> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("leave_group", { p_group: groupId });
  if (error) {
    return {
      error: error.message.includes("settle up")
        ? "Settle up in this group before leaving."
        : "Couldn't leave the group. Try again.",
    };
  }
  revalidatePath("/", "layout");
  redirect("/groups");
}

export async function removeMember(groupId: string, userId: string): Promise<{ error?: string }> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("remove_member", { p_group: groupId, p_user: userId });
  if (error) {
    return {
      error: error.message.includes("settled")
        ? "They need to be settled up first."
        : "Couldn't remove them. Try again.",
    };
  }
  revalidatePath("/", "layout");
  return {};
}

export async function updateGroup(groupId: string, _: FormState, form: FormData): Promise<FormState> {
  const name = String(form.get("name") ?? "").trim();
  const icon = String(form.get("icon") ?? "");
  if (!name) return { error: "Give your group a name." };
  if (name.length > 50) return { error: "Keep the name under 50 characters." };

  const supabase = await createClient();
  const { error } = await supabase.rpc("update_group", { p_group: groupId, p_name: name, p_icon: icon });
  if (error) return { error: "Couldn't save the changes. Try again." };

  revalidatePath("/", "layout");
  redirect(`/groups/${groupId}`);
}

export async function deleteGroup(groupId: string): Promise<{ error: string } | void> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("delete_group", { p_group: groupId });
  if (error) {
    return {
      error: error.message.includes("settled")
        ? "Everyone needs to be settled up before you can delete the group."
        : error.message.includes("owner")
          ? "Only the group owner can delete it."
          : "Couldn't delete the group. Try again.",
    };
  }
  revalidatePath("/", "layout");
  redirect("/groups");
}

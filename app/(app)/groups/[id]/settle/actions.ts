"use server";

import { revalidatePath } from "next/cache";
import { parseRupees } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";

export async function recordSettlement(input: {
  groupId: string;
  from: string;
  to: string;
  amount: string;
}): Promise<{ error?: string }> {
  const amountPaise = parseRupees(input.amount);
  if (amountPaise === null) return { error: "Enter a valid amount." };

  const supabase = await createClient();
  const { error } = await supabase.rpc("record_settlement", {
    p_group: input.groupId,
    p_from: input.from,
    p_to: input.to,
    p_amount: amountPaise,
  });
  if (error) return { error: "Couldn't record that payment. Try again." };
  revalidatePath("/", "layout");
  return {};
}

export async function undoSettlement(groupId: string, settlementId: string): Promise<{ error?: string }> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_settlement_deleted", { p_settlement: settlementId, p_deleted: true });
  if (error) return { error: "Couldn't undo that payment." };
  revalidatePath("/", "layout");
  return {};
}

export async function confirmSettlement(settlementId: string): Promise<{ error?: string }> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("confirm_settlement", { p_settlement: settlementId });
  if (error) return { error: "Couldn't confirm that payment." };
  revalidatePath("/", "layout");
  return {};
}

export async function editSettlement(settlementId: string, amount: string): Promise<{ error?: string }> {
  const amountPaise = parseRupees(amount);
  if (amountPaise === null) return { error: "Enter a valid amount." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("update_settlement", { p_settlement: settlementId, p_amount: amountPaise });
  if (error) return { error: "Couldn't change that payment. Try again." };
  revalidatePath("/", "layout");
  return {};
}

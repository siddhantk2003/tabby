"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { CATEGORIES } from "@/lib/categories";
import { computeSplit, SplitError, type SplitInput, type SplitType } from "@/lib/split";
import { createClient } from "@/lib/supabase/server";

export type ExpenseDraft = {
  groupId: string;
  expenseId?: string;
  title: string;
  amountPaise: number;
  paidBy: string;
  splitType: SplitType;
  inputs: SplitInput[]; // see lib/split.ts for what `value` means per type
  category: string;
  spentAt: string; // YYYY-MM-DD
  note: string;
  receiptPath: string | null;
  /** Editing: the receipt the expense had when the form opened (skips re-attaching it unchanged). */
  originalReceiptPath?: string | null;
  /** Set on new expenses; the server ignores repeats with the same id (safe retries, offline sync). */
  clientId?: string;
};

const SPLIT_TYPES: SplitType[] = ["equal", "exact", "percent", "shares"];

/**
 * Recompute splits on the server from the raw inputs (never trust client-computed shares),
 * then write through the RPC, which re-validates everything in Postgres.
 */
async function writeExpense(d: ExpenseDraft): Promise<{ error: string; authExpired?: true } | { id: string }> {
  const title = d.title.trim();
  if (!title) return { error: "What was it for?" };
  if (title.length > 80) return { error: "Keep the description under 80 characters." };
  if (!SPLIT_TYPES.includes(d.splitType)) return { error: "Pick how to split it." };
  if (!CATEGORIES.some((c) => c.id === d.category)) return { error: "Pick a category." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.spentAt)) return { error: "Pick a date." };

  let splits;
  try {
    splits = computeSplit(d.amountPaise, d.splitType, d.inputs);
  } catch (e) {
    if (e instanceof SplitError) return { error: e.message };
    return { error: "Check the amount." };
  }

  const p_splits = splits.map((s) => ({
    user_id: s.userId,
    share_paise: s.sharePaise,
    weight: d.splitType === "equal" ? null : d.inputs.find((i) => i.userId === s.userId)!.value,
  }));
  const common = {
    p_title: title,
    p_amount: d.amountPaise,
    p_paid_by: d.paidBy,
    p_split_type: d.splitType,
    p_splits,
    p_category: d.category,
    p_spent_at: d.spentAt,
    p_note: d.note.trim(),
  };

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims.sub) return { error: "You've been signed out. Sign in again to save this.", authExpired: true };
  let expenseId = d.expenseId;
  if (expenseId) {
    const { error } = await supabase.rpc("update_expense", { p_expense: expenseId, ...common });
    if (error) return { error: "Couldn't save that expense. Try again." };
  } else {
    const { data, error } = await supabase.rpc("add_expense", {
      p_group: d.groupId,
      ...common,
      p_client_id: d.clientId,
    });
    if (error) return { error: "Couldn't save that expense. Try again." };
    expenseId = data;
  }

  // Receipt is attached separately (the file was uploaded straight to storage by the browser).
  // null removes it. Skipped when nothing changed (saves a round trip on most saves).
  const receiptChanged = d.expenseId ? d.receiptPath !== (d.originalReceiptPath ?? null) : d.receiptPath !== null;
  if (!receiptChanged) return { id: expenseId! };
  // Generated types mark p_path as string, but the SQL function accepts null.
  const { error: receiptError } = await supabase.rpc("set_expense_receipt", {
    p_expense: expenseId!,
    p_path: d.receiptPath as string,
  });
  if (receiptError) return { error: "Saved, but the receipt couldn't be attached. Try again from Edit." };
  return { id: expenseId! };
}

export async function saveExpense(d: ExpenseDraft): Promise<{ error: string; authExpired?: true } | void> {
  const res = await writeExpense(d);
  if ("error" in res) return res;
  revalidatePath("/", "layout");
  redirect(`/groups/${d.groupId}`);
}

/** Used to send expenses saved offline. Same checks as saveExpense, but no redirect. */
export async function syncExpense(
  d: ExpenseDraft,
): Promise<{ ok: true } | { ok: false; error: string } | { ok: false; authExpired: true }> {
  if (d.expenseId || !d.clientId) return { ok: false, error: "Only new expenses can be saved offline." };
  const res = await writeExpense(d);
  if ("authExpired" in res && res.authExpired) return { ok: false, authExpired: true };
  if ("error" in res) {
    return {
      ok: false,
      error:
        res.error === "Couldn't save that expense. Try again."
          ? "The server didn't accept this. Someone may have left the group, or you may no longer be in it."
          : res.error,
    };
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function setExpenseDeleted(groupId: string, expenseId: string, deleted: boolean) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_expense_deleted", { p_expense: expenseId, p_deleted: deleted });
  if (error) return { error: "Couldn't do that. Try again." };
  revalidatePath("/", "layout");
  if (deleted) redirect(`/groups/${groupId}?deleted=${expenseId}`);
  redirect(`/groups/${groupId}`);
}

export async function setSharePaid(groupId: string, expenseId: string, userId: string, paid: boolean) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_share_paid", { p_expense: expenseId, p_user: userId, p_paid: paid });
  if (error) {
    return {
      error: error.message.includes("only they")
        ? "Only they, the person who paid, or the group owner can mark this."
        : "Couldn't update that. Try again.",
    };
  }
  revalidatePath("/", "layout");
  return {};
}

/** Mark several shares paid at once ("Pay all" / "Received all"). Each one is its own linked payment. */
export async function setSharesPaid(groupId: string, items: { expenseId: string; userId: string }[]) {
  const supabase = await createClient();
  for (const it of items.slice(0, 100)) {
    const { error } = await supabase.rpc("set_share_paid", { p_expense: it.expenseId, p_user: it.userId, p_paid: true });
    if (error) {
      revalidatePath("/", "layout");
      return { error: "Some of those couldn't be marked. Refresh and try again." };
    }
  }
  revalidatePath("/", "layout");
  return {};
}

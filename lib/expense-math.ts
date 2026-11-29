/** Pure per-expense helpers (safe to import in browser code). */
import type { SplitType } from "@/lib/split";

export type ExpenseRow = {
  id: string;
  title: string;
  amountPaise: number;
  paidBy: string;
  paidByName: string;
  category: string;
  spentAt: string;
  splitType: SplitType;
  note: string | null;
  receiptPath: string | null;
  splits: { userId: string; sharePaise: number; weight: number | null }[];
  /** People whose share is paid back (per-share payment or covered by a lump payment). The payer is implicit. */
  paidUserIds: string[];
  /** How each paid share was paid, for confirm / undo buttons. */
  sharePayments: Record<string, { settlementId: string; confirmed: boolean; viaLump: boolean }>;
};

/** Shares still owed to the payer, and how many of them are marked paid. */
export function shareProgress(e: ExpenseRow) {
  const owed = e.splits.filter((s) => s.userId !== e.paidBy && s.sharePaise > 0);
  const paid = owed.filter((s) => e.paidUserIds.includes(s.userId));
  return { total: owed.length, paid: paid.length };
}

/**
 * What this expense still means for `me`, after shares marked paid back:
 * positive = others still owe me for it, negative = I still owe for it, 0 = settled.
 */
export function myDelta(e: ExpenseRow, me: string): number {
  if (e.paidBy === me) {
    return e.splits
      .filter((s) => s.userId !== me && !e.paidUserIds.includes(s.userId))
      .reduce((sum, s) => sum + s.sharePaise, 0);
  }
  const mine = e.splits.find((s) => s.userId === me);
  return mine && !e.paidUserIds.includes(me) ? -mine.sharePaise : 0;
}

"use client";

import { useTransition } from "react";
import { setExpenseDeleted } from "./expenses/actions";

export function UndoDeleteBanner({ groupId, expenseId }: { groupId: string; expenseId: string }) {
  const [pending, start] = useTransition();
  return (
    <div role="status" className="mb-4 flex items-center justify-between rounded-card bg-surface-2 px-4 py-3 text-sm">
      Expense deleted.
      <button data-needs-online disabled={pending} onClick={() => start(async () => { await setExpenseDeleted(groupId, expenseId, false); })}
        className="font-semibold text-accent disabled:opacity-60">
        {pending ? "Restoring…" : "Undo"}
      </button>
    </div>
  );
}

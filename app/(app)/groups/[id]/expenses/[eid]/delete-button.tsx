"use client";

import { useEffect, useState, useTransition } from "react";
import { Trash2 } from "lucide-react";
import { setExpenseDeleted } from "../actions";

/** Two-tap delete: first tap arms it for 3s, second tap deletes. Undo is offered afterwards. */
export function DeleteExpenseButton({ groupId, expenseId }: { groupId: string; expenseId: string }) {
  const [armed, setArmed] = useState(false);
  const [pending, start] = useTransition();

  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 3000);
    return () => clearTimeout(t);
  }, [armed]);

  return (
    <button data-needs-online
      type="button"
      disabled={pending}
      onClick={() => {
        if (!armed) return setArmed(true);
        start(async () => {
          await setExpenseDeleted(groupId, expenseId, true);
        });
      }}
      className={`flex items-center gap-2 rounded-xl px-3 py-2 text-sm transition disabled:opacity-60 ${
        armed ? "bg-negative text-bg" : "text-negative hover:bg-surface"
      }`}
    >
      <Trash2 className="size-4" /> {pending ? "Deleting…" : armed ? "Tap again to delete" : "Delete"}
    </button>
  );
}

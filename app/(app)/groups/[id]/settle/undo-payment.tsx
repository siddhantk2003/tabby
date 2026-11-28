"use client";

import { useTransition } from "react";
import { undoSettlement } from "./actions";

export function UndoPaymentButton({ groupId, settlementId }: { groupId: string; settlementId: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => start(async () => { await undoSettlement(groupId, settlementId); })}
      className="text-xs text-muted hover:text-negative disabled:opacity-60"
    >
      {pending ? "Undoing…" : "Undo"}
    </button>
  );
}

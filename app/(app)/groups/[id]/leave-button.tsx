"use client";

import { useEffect, useState, useTransition } from "react";
import { LogOut } from "lucide-react";
import { leaveGroup } from "../actions";

/** Two-tap leave. Disabled (with a reason) while you're not settled up. */
export function LeaveGroupButton({ groupId, myNet }: { groupId: string; myNet: number }) {
  const [armed, setArmed] = useState(false);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 4000);
    return () => clearTimeout(t);
  }, [armed]);

  if (myNet !== 0) {
    return <p className="text-center text-xs text-muted">Settle up in this group to be able to leave it.</p>;
  }

  return (
    <div className="text-center">
      <button data-needs-online
        type="button"
        disabled={pending}
        onClick={() => {
          if (!armed) return setArmed(true);
          start(async () => {
            const res = await leaveGroup(groupId);
            if (res?.error) setError(res.error);
          });
        }}
        className={`inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm transition disabled:opacity-60 ${
          armed ? "bg-negative text-bg" : "text-muted hover:bg-surface hover:text-negative"
        }`}
      >
        <LogOut className="size-4" />
        {pending ? "Leaving…" : armed ? "Tap again to leave" : "Leave group"}
      </button>
      {error && <p role="alert" className="mt-2 text-sm text-negative">{error}</p>}
    </div>
  );
}

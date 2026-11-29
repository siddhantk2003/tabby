"use client";

import { useEffect, useState, useTransition } from "react";
import { removeMember } from "../actions";

/** Owner-only, two taps. Shown only for members who are settled up. */
export function RemoveMemberButton({ groupId, userId, name }: { groupId: string; userId: string; name: string }) {
  const [armed, setArmed] = useState(false);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 4000);
    return () => clearTimeout(t);
  }, [armed]);

  return (
    <span className="flex flex-col items-end">
      <button
        data-needs-online
        type="button"
        disabled={pending}
        aria-label={`Remove ${name} from the group`}
        onClick={() => {
          if (!armed) return setArmed(true);
          start(async () => {
            const res = await removeMember(groupId, userId);
            if (res.error) setError(res.error);
          });
        }}
        className={`rounded-lg px-2 py-1 text-xs transition disabled:opacity-60 ${
          armed ? "bg-negative font-semibold text-bg" : "text-muted hover:text-negative"
        }`}
      >
        {pending ? "Removing…" : armed ? "Tap to remove" : "Remove"}
      </button>
      {error && <span role="alert" className="text-xs text-negative">{error}</span>}
    </span>
  );
}

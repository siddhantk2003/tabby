"use client";

import { useEffect, useState, useTransition } from "react";
import { Trash2 } from "lucide-react";
import { deleteGroup } from "../../actions";

/** Two-tap delete: the first tap arms it for 4s, the second deletes. */
export function DeleteGroupButton({ groupId }: { groupId: string }) {
  const [armed, setArmed] = useState(false);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 4000);
    return () => clearTimeout(t);
  }, [armed]);

  return (
    <div>
      <button
        data-needs-online
        type="button"
        disabled={pending}
        onClick={() => {
          if (!armed) return setArmed(true);
          start(async () => {
            const res = await deleteGroup(groupId);
            if (res?.error) {
              setError(res.error);
              setArmed(false);
            }
          });
        }}
        className={`flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold transition disabled:opacity-60 ${
          armed ? "bg-negative text-bg" : "bg-negative/10 text-negative hover:bg-negative/20"
        }`}
      >
        <Trash2 className="size-4" />
        {pending ? "Deleting…" : armed ? "Tap again to delete for everyone" : "Delete group"}
      </button>
      {error && (
        <p role="alert" className="mt-2 text-sm text-negative">
          {error}
        </p>
      )}
    </div>
  );
}

"use client";

import { useTransition, useState } from "react";
import { Check, Clock } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { formatPaise } from "@/lib/money";
import { setSharePaid } from "@/app/(app)/groups/[id]/expenses/actions";

type Share = { userId: string; name: string; sharePaise: number; paid: boolean };

/**
 * Who has paid back their share of this expense, and who is yet to.
 * Everyone in the group sees it; the share owner, the payer and the group owner can change it.
 */
export function ShareStatus({
  groupId,
  expenseId,
  payerId,
  payerName,
  shares,
  me,
  isOwner,
}: {
  groupId: string;
  expenseId: string;
  payerId: string;
  payerName: string;
  shares: Share[];
  me: string;
  isOwner: boolean;
}) {
  const owed = shares.filter((s) => s.userId !== payerId && s.sharePaise > 0);
  const paidCount = owed.filter((s) => s.paid).length;
  const payerLabel = payerId === me ? "you" : payerName;

  return (
    <section className="rounded-card bg-surface p-5">
      <div className="flex items-baseline justify-between gap-3">
        <p className="font-semibold">Paid back to {payerLabel}</p>
        <p className="text-xs text-muted tabular-nums">
          {owed.length === 0 ? "nothing owed" : `${paidCount} of ${owed.length} paid`}
        </p>
      </div>
      {owed.length > 0 && (
        <ul className="mt-3 space-y-3">
          {owed.map((s) => (
            <ShareRow
              key={s.userId}
              share={s}
              groupId={groupId}
              expenseId={expenseId}
              me={me}
              canMark={s.userId === me || payerId === me || isOwner}
              receiverIsMe={payerId === me}
            />
          ))}
        </ul>
      )}
      <p className="mt-4 text-xs text-muted">
        Marking a share paid records a payment to {payerLabel}, so balances and Settle up update too.
      </p>
    </section>
  );
}

function ShareRow({
  share,
  groupId,
  expenseId,
  me,
  canMark,
  receiverIsMe,
}: {
  share: Share;
  groupId: string;
  expenseId: string;
  me: string;
  canMark: boolean;
  receiverIsMe: boolean;
}) {
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const isMe = share.userId === me;

  function toggle(paid: boolean) {
    setError("");
    start(async () => {
      const res = await setSharePaid(groupId, expenseId, share.userId, paid);
      if (res.error) setError(res.error);
    });
  }

  return (
    <li>
      <div className="flex items-center gap-3">
        <Avatar name={share.name} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm">{isMe ? "You" : share.name}</p>
          <p className="flex items-center gap-1 text-xs whitespace-nowrap">
            <span className="text-fg tabular-nums">{formatPaise(share.sharePaise)}</span>
            <span className="text-muted">·</span>
            <span className={`flex items-center gap-1 ${share.paid ? "text-positive" : "text-muted"}`}>
              {share.paid ? <Check className="size-3" /> : <Clock className="size-3" />}
              {share.paid ? "Paid" : "Yet to pay"}
            </span>
          </p>
        </div>
        {canMark && (
          <button
            type="button"
            disabled={pending}
            onClick={() => toggle(!share.paid)}
            className={`w-20 shrink-0 rounded-lg px-2 py-1.5 text-xs font-semibold disabled:opacity-60 ${
              share.paid ? "bg-surface-2 text-muted hover:text-fg" : "bg-accent text-accent-fg"
            }`}
          >
            {pending ? "…" : share.paid ? "Undo" : isMe ? "I paid" : receiverIsMe ? "Received" : "Mark paid"}
          </button>
        )}
      </div>
      {error && <p role="alert" className="mt-1 text-xs text-negative">{error}</p>}
    </li>
  );
}

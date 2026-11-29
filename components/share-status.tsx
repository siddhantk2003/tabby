"use client";

import { useState, useTransition } from "react";
import { Check, CheckCheck, Clock } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { formatPaise } from "@/lib/money";
import { setSharePaid } from "@/app/(app)/groups/[id]/expenses/actions";
import { confirmSettlement, undoSettlement } from "@/app/(app)/groups/[id]/settle/actions";

type Share = {
  userId: string;
  name: string;
  sharePaise: number;
  /** Set when paid: which payment covers it and whether the payer of the bill confirmed it. */
  payment: { settlementId: string; confirmed: boolean; viaLump: boolean } | null;
};

/**
 * Who has paid back their share of this expense, and who is yet to. Everyone in the group sees it.
 * Only the person who owes can mark their share paid; the person who paid the bill confirms it
 * (or says it never arrived).
 */
export function ShareStatus({
  groupId,
  expenseId,
  payerId,
  payerName,
  shares,
  me,
}: {
  groupId: string;
  expenseId: string;
  payerId: string;
  payerName: string;
  shares: Share[];
  me: string;
}) {
  const owed = shares.filter((s) => s.userId !== payerId && s.sharePaise > 0);
  const paidCount = owed.filter((s) => s.payment).length;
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
            <ShareRow key={s.userId} share={s} groupId={groupId} expenseId={expenseId} me={me} iAmPayer={payerId === me} />
          ))}
        </ul>
      )}
      <p className="mt-4 text-xs text-muted">
        Only the person who owes marks it paid; {payerLabel} then confirm{payerId === me ? "" : "s"} it. Balances and
        Settle up update right away.
      </p>
    </section>
  );
}

function ShareRow({
  share,
  groupId,
  expenseId,
  me,
  iAmPayer,
}: {
  share: Share;
  groupId: string;
  expenseId: string;
  me: string;
  iAmPayer: boolean;
}) {
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const isMe = share.userId === me;
  const p = share.payment;
  const iPayerPending = iAmPayer && !!p && !p.confirmed;

  function run(fn: () => Promise<{ error?: string }>) {
    setError("");
    start(async () => {
      const res = await fn();
      if (res.error) setError(res.error);
    });
  }

  const status = !p ? (
    <span className="flex items-center gap-1 text-muted"><Clock className="size-3" /> Yet to pay</span>
  ) : p.confirmed ? (
    <span className="flex items-center gap-1 text-positive"><CheckCheck className="size-3" /> Paid · confirmed</span>
  ) : (
    <span className="flex items-center gap-1 text-positive"><Check className="size-3" /> Paid · awaiting confirmation</span>
  );

  const btn = "shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-semibold disabled:opacity-60";

  return (
    <li>
      <div className="flex items-center gap-3">
        <Avatar name={share.name} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm">{isMe ? "You" : share.name}</p>
          <p className="flex flex-wrap items-center gap-x-1 text-xs">
            <span className="text-fg tabular-nums">{formatPaise(share.sharePaise)}</span>
            <span className="text-muted">·</span>
            {status}
            {p?.viaLump && <span className="text-muted">(via Settle up)</span>}
          </p>
        </div>

        {/* The person who owes: mark paid, or undo their own per-share payment. */}
        {isMe && !p && (
          <button data-needs-online type="button" disabled={pending} className={`${btn} bg-accent text-accent-fg`}
            onClick={() => run(() => setSharePaid(groupId, expenseId, share.userId, true))}>
            {pending ? "…" : "I paid"}
          </button>
        )}
        {isMe && p && !p.viaLump && !p.confirmed && (
          <button data-needs-online type="button" disabled={pending} className={`${btn} bg-surface-2 text-muted hover:text-fg`}
            onClick={() => run(() => setSharePaid(groupId, expenseId, share.userId, false))}>
            {pending ? "…" : "Undo"}
          </button>
        )}

      </div>
      {/* The person who paid the bill: confirm it arrived, or reject it. */}
      {iPayerPending && p && (
        <div className="mt-2 flex gap-2 pl-11">
          <button data-needs-online type="button" disabled={pending} className={`${btn} bg-accent text-accent-fg`}
            onClick={() => run(() => confirmSettlement(p.settlementId))}>
            Confirm
          </button>
          <button data-needs-online type="button" disabled={pending} className={`${btn} bg-surface-2 text-muted hover:text-negative`}
            title="You didn't get this money"
            onClick={() => run(() => (p.viaLump ? undoSettlement(groupId, p.settlementId) : setSharePaid(groupId, expenseId, share.userId, false)))}>
            Not received
          </button>
        </div>
      )}
      {error && <p role="alert" className="mt-1 text-xs text-negative">{error}</p>}
    </li>
  );
}

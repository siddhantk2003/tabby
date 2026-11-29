"use client";

import { useTransition } from "react";
import { CheckCheck } from "lucide-react";
import { formatPaise } from "@/lib/money";
import { confirmSettlement, undoSettlement } from "./actions";

const when = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short" });

/** One recorded payment: the sender can undo it, the receiver confirms or rejects it. */
export function PaymentRow({
  groupId,
  payment,
  fromLabel,
  toLabel,
  iSent,
  iReceived,
}: {
  groupId: string;
  payment: { id: string; amountPaise: number; createdAt: string; confirmed: boolean };
  fromLabel: string;
  toLabel: string;
  iSent: boolean;
  iReceived: boolean;
}) {
  const [pending, start] = useTransition();
  const btn = "rounded-lg px-2.5 py-1.5 text-xs font-semibold disabled:opacity-60";
  return (
    <li className="py-3 text-sm">
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <p>
            {fromLabel} paid {toLabel}
          </p>
          <p className="text-xs text-muted">
            {when.format(new Date(payment.createdAt))} ·{" "}
            {payment.confirmed ? (
              <span className="inline-flex items-center gap-1 text-positive">
                <CheckCheck className="size-3" /> confirmed
              </span>
            ) : (
              "awaiting confirmation"
            )}
          </p>
        </div>
        <p className="font-semibold tabular-nums">{formatPaise(payment.amountPaise)}</p>
      </div>
      {iReceived && !payment.confirmed && (
        <div className="mt-2 flex gap-2">
          <button data-needs-online type="button" disabled={pending} className={`${btn} bg-accent text-accent-fg`}
            onClick={() => start(async () => { await confirmSettlement(payment.id); })}>
            Confirm
          </button>
          <button data-needs-online type="button" disabled={pending} className={`${btn} bg-surface-2 text-muted hover:text-negative`}
            onClick={() => start(async () => { await undoSettlement(groupId, payment.id); })}>
            Not received
          </button>
        </div>
      )}
      {iSent && !payment.confirmed && (
        <button data-needs-online type="button" disabled={pending} className="mt-1 text-xs text-muted hover:text-negative disabled:opacity-60"
          onClick={() => start(async () => { await undoSettlement(groupId, payment.id); })}>
          {pending ? "Undoing…" : "Undo"}
        </button>
      )}
    </li>
  );
}

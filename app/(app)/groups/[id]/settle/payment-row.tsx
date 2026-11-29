"use client";

import { useEffect, useState, useTransition } from "react";
import { CheckCheck, Pencil } from "lucide-react";
import { formatPaise, paiseToInput, parseRupees } from "@/lib/money";
import { confirmSettlement, editSettlement, undoSettlement } from "./actions";

const when = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short" });

/**
 * One recorded payment.
 *  - Sender: can fix the amount (the receiver then confirms again) and undo it until confirmed.
 *  - Receiver: confirms or rejects it; once confirmed, only they can remove it.
 */
export function PaymentRow({
  groupId,
  payment,
  fromLabel,
  toLabel,
  toName,
  iSent,
  iReceived,
}: {
  groupId: string;
  payment: { id: string; amountPaise: number; createdAt: string; confirmed: boolean; perExpense: boolean };
  fromLabel: string;
  toLabel: string;
  toName: string;
  iSent: boolean;
  iReceived: boolean;
}) {
  const [pending, start] = useTransition();
  const [editing, setEditing] = useState(false);
  const [amount, setAmount] = useState(paiseToInput(payment.amountPaise));
  const [armedRemove, setArmedRemove] = useState(false);
  const [error, setError] = useState("");
  const btn = "rounded-lg px-2.5 py-1.5 text-xs font-semibold disabled:opacity-60";

  useEffect(() => {
    if (!armedRemove) return;
    const t = setTimeout(() => setArmedRemove(false), 4000);
    return () => clearTimeout(t);
  }, [armedRemove]);

  function run(fn: () => Promise<{ error?: string }>, after?: () => void) {
    setError("");
    start(async () => {
      const res = await fn();
      if (res.error) setError(res.error);
      else after?.();
    });
  }

  return (
    <li className="py-3 text-sm">
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <p>
            {fromLabel} paid {toLabel}
            {payment.perExpense && <span className="text-muted"> · for one expense</span>}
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

      {/* Receiver: confirm / reject; after confirming, remove (e.g. the transfer bounced). */}
      {iReceived && !payment.confirmed && (
        <div className="mt-2 flex gap-2">
          <button data-needs-online type="button" disabled={pending} className={`${btn} bg-accent text-accent-fg`}
            onClick={() => run(() => confirmSettlement(payment.id))}>
            Confirm
          </button>
          <button data-needs-online type="button" disabled={pending} className={`${btn} bg-surface-2 text-muted hover:text-negative`}
            onClick={() => run(() => undoSettlement(groupId, payment.id))}>
            Not received
          </button>
        </div>
      )}
      {iReceived && payment.confirmed && (
        <button data-needs-online type="button" disabled={pending}
          className={`mt-1 ${btn} ${armedRemove ? "bg-negative text-bg" : "px-0 font-normal text-muted hover:text-negative"}`}
          onClick={() => (armedRemove ? run(() => undoSettlement(groupId, payment.id)) : setArmedRemove(true))}>
          {armedRemove ? "Tap again: I didn't actually get this" : "Remove"}
        </button>
      )}

      {/* Sender: fix the amount; undo while unconfirmed. */}
      {iSent && !editing && (
        <div className="mt-1 flex gap-3">
          {!payment.perExpense && (
            <button data-needs-online type="button" disabled={pending}
              className="inline-flex items-center gap-1 text-xs text-muted hover:text-fg disabled:opacity-60"
              onClick={() => setEditing(true)}>
              <Pencil className="size-3" /> Edit amount
            </button>
          )}
          {!payment.confirmed && (
            <button data-needs-online type="button" disabled={pending} className="text-xs text-muted hover:text-negative disabled:opacity-60"
              onClick={() => run(() => undoSettlement(groupId, payment.id))}>
              {pending ? "Undoing…" : "Undo"}
            </button>
          )}
        </div>
      )}
      {iSent && editing && (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <div className="relative w-32">
            <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-muted">₹</span>
            <input aria-label="Correct amount" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)}
              className="w-full rounded-lg border border-line bg-bg py-1.5 pr-3 pl-6 text-sm outline-none focus:border-accent" />
          </div>
          <button data-needs-online type="button" disabled={pending || parseRupees(amount) === null}
            className={`${btn} bg-accent text-accent-fg`}
            onClick={() => run(() => editSettlement(payment.id, amount), () => setEditing(false))}>
            {pending ? "Saving…" : "Save"}
          </button>
          <button type="button" className="text-xs text-muted hover:text-fg" onClick={() => setEditing(false)}>
            Cancel
          </button>
          {payment.confirmed && (
            <p className="w-full text-xs text-muted">{toName} will need to confirm the new amount.</p>
          )}
        </div>
      )}
      {error && <p role="alert" className="mt-1 text-xs text-negative">{error}</p>}
    </li>
  );
}

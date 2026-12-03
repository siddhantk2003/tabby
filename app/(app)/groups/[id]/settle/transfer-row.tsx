"use client";

import { useState, useTransition } from "react";
import { ArrowRight, Check } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { formatPaise, paiseToInput, parseRupees } from "@/lib/money";
import { UpiPayButton } from "@/components/upi-pay-button";
import { recordSettlement } from "./actions";

type Person = { id: string; name: string; upiId: string | null };

export function TransferRow({
  groupId,
  groupName,
  from,
  to,
  amountPaise,
  me,
}: {
  groupId: string;
  groupName: string;
  from: Person;
  to: Person;
  amountPaise: number;
  me: string;
}) {
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState(paiseToInput(amountPaise));
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  // Only the person sending money records it; the receiver confirms it in "Recorded payments".
  const iPay = from.id === me;
  const iReceive = to.id === me;
  const typed = parseRupees(amount);

  function save() {
    setError("");
    start(async () => {
      const res = await recordSettlement({ groupId, from: from.id, to: to.id, amount });
      if (res.error) setError(res.error);
      else setOpen(false);
    });
  }

  return (
    <li className={`rounded-card p-4 ${iPay || iReceive ? "bg-surface-2" : "bg-surface"}`}>
      <div className="flex items-center gap-3">
        <Avatar name={from.name} />
        <ArrowRight className="size-4 shrink-0 text-muted" />
        <Avatar name={to.name} />
        <p className="min-w-0 flex-1 text-sm">
          <span className="font-medium">{iPay ? "You" : from.name}</span>
          <span className="text-muted"> {iPay ? "pay" : "pays"} </span>
          <span className="font-medium">{iReceive ? "you" : to.name}</span>
        </p>
        <p className={`font-semibold tabular-nums ${iPay ? "text-negative" : iReceive ? "text-positive" : ""}`}>
          {formatPaise(amountPaise)}
        </p>
      </div>

      {iPay && !open && (
        <div className="mt-3 flex flex-wrap gap-2">
          {iPay && to.upiId && (
            <UpiPayButton
              id={`smart:${groupId}:${to.id}:${amountPaise}`}
              upiId={to.upiId}
              payeeName={to.name}
              amountPaise={amountPaise}
              note={`splityy: ${groupName}`}
              onMarkPaid={() =>
                recordSettlement({ groupId, from: from.id, to: to.id, amount: paiseToInput(amountPaise) })
              }
            />
          )}
          <button data-needs-online
            type="button"
            onClick={() => setOpen(true)}
            className="flex items-center gap-2 rounded-xl bg-bg px-3 py-2 text-sm hover:text-accent"
          >
            <Check className="size-4" /> Mark as paid
          </button>
          {iPay && !to.upiId && (
            <p className="self-center text-xs text-muted">{to.name} hasn&apos;t added a UPI ID yet.</p>
          )}
        </div>
      )}

      {open && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <label htmlFor={`amt-${from.id}-${to.id}`} className="text-sm text-muted">
            You paid
          </label>
          <div className="relative w-36">
            <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-muted">₹</span>
            <input
              id={`amt-${from.id}-${to.id}`}
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full rounded-lg border border-line bg-bg py-2 pr-3 pl-6 text-sm outline-none focus:border-accent"
            />
          </div>
          <button data-needs-online
            type="button"
            disabled={pending || typed === null}
            onClick={save}
            className="rounded-xl bg-accent px-3 py-2 text-sm font-semibold text-accent-fg disabled:opacity-60"
          >
            {pending ? "Saving…" : "Record"}
          </button>
          <button data-needs-online type="button" onClick={() => setOpen(false)} className="px-2 py-2 text-sm text-muted hover:text-fg">
            Cancel
          </button>
          {typed !== null && typed < amountPaise && (
            <p className="w-full text-xs text-muted">Partial payment: {formatPaise(amountPaise - typed)} will still be owed.</p>
          )}
          {typed !== null && typed > amountPaise && (
            <p className="w-full text-xs text-negative">That&apos;s more than what&apos;s owed here.</p>
          )}
        </div>
      )}
      {iReceive && !open && (
        <p className="mt-2 text-xs text-muted">{from.name} records this when they pay; you&apos;ll confirm it below.</p>
      )}
      {error && <p role="alert" className="mt-2 text-sm text-negative">{error}</p>}
    </li>
  );
}

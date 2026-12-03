"use client";

import { useState, useTransition } from "react";
import { Check } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { formatPaise } from "@/lib/money";
import { UpiPayButton } from "@/components/upi-pay-button";
import type { ShareDebt } from "@/lib/settle";
import { setSharePaid, setSharesPaid } from "../expenses/actions";

type Person = { id: string; name: string; upiId: string | null };
type Pair = { from: string; to: string; totalPaise: number; items: ShareDebt[] };

const dateFmt = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short" });

export function ExpenseByExpense({
  groupId,
  groupName,
  pairs,
  people,
  me,
  payableIds,
  leftoverPaise,
  coveredCount,
}: {
  groupId: string;
  groupName: string;
  pairs: Pair[];
  people: Record<string, Person>;
  me: string;
  /** Expenses (of mine) I should actually pay; the rest are covered by my overall balance. */
  payableIds: string[];
  leftoverPaise: number;
  coveredCount: number;
}) {
  const payable = new Set(payableIds);
  const iOwe = pairs.filter((p) => p.from === me);
  const owedToMe = pairs.filter((p) => p.to === me);
  const others = pairs.filter((p) => p.from !== me && p.to !== me);
  const person = (id: string) => people[id] ?? { id, name: "Someone", upiId: null };

  if (pairs.length === 0) {
    return <p className="rounded-card bg-surface p-6 text-center text-sm text-muted">Every expense share is paid back.</p>;
  }

  return (
    <div className="space-y-8">
      {iOwe.length > 0 && (
        <section>
          <h2 className="mb-3 text-lg font-bold tracking-tight">You owe</h2>
          {coveredCount > 0 && (
            <p className="mb-3 rounded-xl bg-surface-2 px-3 py-2 text-sm">
              {payable.size === 0 && leftoverPaise === 0
                ? "Overall you don't owe anything here: what others owe you and payments already made cover these. Nothing to pay."
                : `${coveredCount} ${coveredCount === 1 ? "share is" : "shares are"} already covered by what others owe you or payments you've made, so ${coveredCount === 1 ? "it has" : "they have"} no pay button.`}
              {leftoverPaise > 0 && (
                <>
                  {" "}You still owe <b>{formatPaise(leftoverPaise)}</b> overall, which doesn&apos;t match a whole share: pay
                  it with Smart settle.
                </>
              )}
            </p>
          )}
          <ul className="space-y-3">
            {iOwe.map((p) => (
              <OwePair key={p.to} pair={p} other={person(p.to)} groupId={groupId} groupName={groupName} payable={payable} />
            ))}
          </ul>
        </section>
      )}

      {owedToMe.length > 0 && (
        <section>
          <h2 className="mb-1 text-lg font-bold tracking-tight">Owed to you</h2>
          <p className="mb-3 text-xs text-muted">They mark these when they pay; you confirm on the expense or below.</p>
          <ReadOnlyPairs pairs={owedToMe} label={(p) => person(p.from).name} />
        </section>
      )}

      {others.length > 0 && (
        <section>
          <h2 className="mb-3 text-lg font-bold tracking-tight">Between others</h2>
          <ReadOnlyPairs pairs={others} label={(p) => `${person(p.from).name} → ${person(p.to).name}`} />
        </section>
      )}
    </div>
  );
}

function ReadOnlyPairs({ pairs, label }: { pairs: Pair[]; label: (p: Pair) => string }) {
  return (
    <ul className="divide-y divide-line rounded-card bg-surface px-4">
      {pairs.map((p) => (
        <li key={`${p.from}-${p.to}`} className="flex items-center gap-3 py-3 text-sm">
          <p className="min-w-0 flex-1">
            {label(p)}
            <span className="text-muted"> · {p.items.length} {p.items.length === 1 ? "expense" : "expenses"}</span>
          </p>
          <p className="font-semibold tabular-nums">{formatPaise(p.totalPaise)}</p>
        </li>
      ))}
    </ul>
  );
}

function OwePair({
  pair,
  other,
  groupId,
  groupName,
  payable,
}: {
  pair: Pair;
  other: Person;
  groupId: string;
  groupName: string;
  payable: Set<string>;
}) {
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const toPay = pair.items.filter((i) => payable.has(i.expenseId));
  const toPayTotal = toPay.reduce((n, i) => n + i.amountPaise, 0);

  function markAll() {
    setError("");
    start(async () => {
      const res = await setSharesPaid(groupId, toPay.map((i) => ({ expenseId: i.expenseId, userId: i.from })));
      if (res.error) setError(res.error);
    });
  }

  return (
    <li className="rounded-card bg-surface p-4">
      <div className="flex items-center gap-3">
        <Avatar name={other.name} />
        <p className="min-w-0 flex-1 truncate font-medium">{other.name}</p>
        {toPayTotal > 0 ? (
          <p className="font-semibold tabular-nums text-negative">{formatPaise(toPayTotal)}</p>
        ) : (
          <p className="text-xs text-muted">covered</p>
        )}
      </div>

      <ul className="mt-3 space-y-2 border-t border-line pt-3">
        {pair.items.map((i) => (
          <ShareLine key={i.expenseId} item={i} other={other} groupId={groupId} payable={payable.has(i.expenseId)} />
        ))}
      </ul>

      {toPay.length > 1 && (
        <div className="mt-3 flex flex-wrap gap-2 border-t border-line pt-3">
          {other.upiId && (
            <UpiPayButton
              id={`all:${groupId}:${other.id}:${toPay.map((i) => i.expenseId).join(",")}`}
              upiId={other.upiId}
              payeeName={other.name}
              amountPaise={toPayTotal}
              note={`splityy: ${groupName}`}
              label={`Pay all ${formatPaise(toPayTotal)}`}
              onMarkPaid={() => setSharesPaid(groupId, toPay.map((i) => ({ expenseId: i.expenseId, userId: i.from })))}
            />
          )}
          <button data-needs-online type="button" disabled={pending} onClick={markAll}
            className="flex items-center gap-2 rounded-xl bg-surface-2 px-3 py-2 text-sm hover:text-accent disabled:opacity-60">
            <Check className="size-4" /> {pending ? "Saving…" : "Mark all paid"}
          </button>
        </div>
      )}
      {toPay.length > 0 && !other.upiId && (
        <p className="mt-2 text-xs text-muted">{other.name} hasn&apos;t added a UPI ID yet.</p>
      )}
      {error && <p role="alert" className="mt-2 text-sm text-negative">{error}</p>}
    </li>
  );
}

function ShareLine({ item, other, groupId, payable }: { item: ShareDebt; other: Person; groupId: string; payable: boolean }) {
  const [pending, start] = useTransition();
  return (
    <li className={`flex items-center gap-2 text-sm ${payable ? "" : "opacity-60"}`}>
      <div className="min-w-0 flex-1">
        <p className="truncate">{item.title}</p>
        <p className="text-xs text-muted">
          {dateFmt.format(new Date(item.spentAt))} · <span className="tabular-nums">{formatPaise(item.amountPaise)}</span>
          {!payable && " · covered by your balance"}
        </p>
      </div>
      {payable && other.upiId && (
        <UpiPayButton
          compact
          id={`share:${item.expenseId}:${item.from}`}
          upiId={other.upiId}
          payeeName={other.name}
          amountPaise={item.amountPaise}
          note={`splityy: ${item.title}`}
          onMarkPaid={() => setSharePaid(groupId, item.expenseId, item.from, true)}
        />
      )}
      {payable && (
        <button data-needs-online type="button" disabled={pending}
          onClick={() => start(async () => { await setSharePaid(groupId, item.expenseId, item.from, true); })}
          className="w-20 shrink-0 rounded-lg bg-accent px-2 py-1.5 text-xs font-semibold text-accent-fg disabled:opacity-60">
          {pending ? "…" : "I paid"}
        </button>
      )}
    </li>
  );
}

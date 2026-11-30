"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Avatar } from "@/components/avatar";
import { ReceiptField } from "@/components/receipt-field";
import { CATEGORIES } from "@/lib/categories";
import { bpToInput, formatPaise, paiseToInput, parsePercent, parseRupees } from "@/lib/money";
import { computeSplit, SplitError, type SplitInput, type SplitType } from "@/lib/split";
import { saveExpense, type ExpenseDraft } from "@/app/(app)/groups/[id]/expenses/actions";
import { enqueue, isNetworkError } from "@/lib/offline-queue";
import { localKV, notifyQueueChanged } from "@/lib/offline-store";

/** `former`: has left the group but is part of this (older) expense. */
type Member = { id: string; name: string; former?: boolean };

export type ExpenseInitial = {
  expenseId: string;
  title: string;
  amountPaise: number;
  paidBy: string;
  splitType: SplitType;
  category: string;
  spentAt: string;
  note: string | null;
  receiptPath: string | null;
  splits: { userId: string; weight: number | null }[];
};

const SPLIT_TABS: { id: SplitType; label: string }[] = [
  { id: "equal", label: "Equally" },
  { id: "exact", label: "Exact ₹" },
  { id: "percent", label: "%" },
  { id: "shares", label: "Shares" },
];

function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Per-type raw text the user typed, keyed by member id. */
function initialFields(members: Member[], initial?: ExpenseInitial) {
  const included: Record<string, boolean> = {};
  const exact: Record<string, string> = {};
  const percent: Record<string, string> = {};
  const shares: Record<string, string> = {};
  for (const m of members) {
    const s = initial?.splits.find((x) => x.userId === m.id);
    included[m.id] = initial ? !!s : true;
    exact[m.id] = initial?.splitType === "exact" && s?.weight != null ? paiseToInput(s.weight) : "";
    percent[m.id] = initial?.splitType === "percent" && s?.weight != null ? bpToInput(s.weight) : "";
    // New expense: everyone gets 1 share. Editing: keep the saved shares, and people who weren't
    // in the expense start at 0 (defaulting them to 1 would quietly add them on save).
    shares[m.id] = !initial ? "1" : s ? (initial.splitType === "shares" && s.weight != null ? String(s.weight) : "1") : "0";
  }
  return { included, exact, percent, shares };
}

export function ExpenseForm({
  groupId,
  groupName,
  members,
  me,
  initial,
}: {
  groupId: string;
  groupName: string;
  members: Member[];
  me: string;
  initial?: ExpenseInitial;
}) {
  const [title, setTitle] = useState(initial?.title ?? "");
  const [amount, setAmount] = useState(initial ? paiseToInput(initial.amountPaise) : "");
  const [paidBy, setPaidBy] = useState(initial?.paidBy ?? me);
  const [splitType, setSplitType] = useState<SplitType>(initial?.splitType ?? "equal");
  const [category, setCategory] = useState(initial?.category ?? "food");
  const [spentAt, setSpentAt] = useState(initial?.spentAt ?? today());
  const [note, setNote] = useState(initial?.note ?? "");
  const [receiptPath, setReceiptPath] = useState<string | null>(initial?.receiptPath ?? null);
  const [fields, setFields] = useState(() => initialFields(members, initial));
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  // Someone in this expense has left the group: their share can't change, so the money is locked.
  const formerNames = members.filter((m) => m.former).map((m) => m.name);
  const moneyLocked = formerNames.length > 0;
  // One id per new expense, kept across retries, so the server never saves it twice.
  const [clientId] = useState(() => (initial ? undefined : crypto.randomUUID()));

  const amountPaise = parseRupees(amount);

  /** Convert what's typed into SplitInput[]; returns an error string if a field is unreadable. */
  const inputs = useMemo((): SplitInput[] | string => {
    switch (splitType) {
      case "equal":
        return members.filter((m) => fields.included[m.id]).map((m) => ({ userId: m.id, value: 1 }));
      case "exact": {
        const out: SplitInput[] = [];
        for (const m of members) {
          const raw = fields.exact[m.id]!.trim();
          if (!raw) continue;
          const v = parseRupees(raw, { allowZero: true });
          if (v === null) return `Check ${m.name}'s amount.`;
          out.push({ userId: m.id, value: v });
        }
        return out;
      }
      case "percent": {
        const out: SplitInput[] = [];
        for (const m of members) {
          const raw = fields.percent[m.id]!.trim();
          if (!raw) continue;
          const v = parsePercent(raw);
          if (v === null) return `Check ${m.name}'s percentage.`;
          out.push({ userId: m.id, value: v });
        }
        return out;
      }
      case "shares": {
        const out: SplitInput[] = [];
        for (const m of members) {
          const raw = fields.shares[m.id]!.trim();
          if (!raw || raw === "0") continue;
          if (!/^\d{1,3}$/.test(raw)) return `Shares for ${m.name} must be a whole number.`;
          out.push({ userId: m.id, value: Number(raw) });
        }
        return out;
      }
    }
  }, [splitType, members, fields]);

  const preview = useMemo(() => {
    if (amountPaise === null) return { error: amount ? "Enter a valid amount." : "", shares: {} };
    if (typeof inputs === "string") return { error: inputs, shares: {} };
    try {
      const r = computeSplit(amountPaise, splitType, inputs);
      return { error: "", shares: Object.fromEntries(r.map((s) => [s.userId, s.sharePaise])) };
    } catch (e) {
      return { error: e instanceof SplitError ? e.message : "Check the split.", shares: {} };
    }
  }, [amountPaise, amount, inputs, splitType]);

  // Running total hint for exact / percent.
  const remaining = useMemo(() => {
    if (typeof inputs === "string") return null;
    if (splitType === "exact" && amountPaise !== null) {
      const left = amountPaise - inputs.reduce((s, i) => s + i.value, 0);
      return left === 0 ? null : `${formatPaise(Math.abs(left))} ${left > 0 ? "left" : "over"}`;
    }
    if (splitType === "percent") {
      const left = 10_000 - inputs.reduce((s, i) => s + i.value, 0);
      return left === 0 ? null : `${bpToInput(Math.abs(left))}% ${left > 0 ? "left" : "over"}`;
    }
    return null;
  }, [inputs, splitType, amountPaise]);

  function setField(kind: "exact" | "percent" | "shares", id: string, value: string) {
    setFields((f) => ({ ...f, [kind]: { ...f[kind], [id]: value } }));
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (amountPaise === null) return setError("Enter a valid amount.");
    if (typeof inputs === "string") return setError(inputs);
    if (preview.error) return setError(preview.error);

    const draft: ExpenseDraft = {
      groupId,
      expenseId: initial?.expenseId,
      title,
      amountPaise,
      paidBy,
      splitType,
      inputs,
      category,
      spentAt,
      note,
      receiptPath,
      originalReceiptPath: initial?.receiptPath ?? null,
      clientId,
    };
    startTransition(async () => {
      const keepOnPhone = () => {
        enqueue(localKV, {
          clientId: clientId!,
          userId: me,
          groupId,
          groupName,
          title: title.trim(),
          amountPaise,
          draft, // a receipt uploaded before the signal dropped is already stored; keep it
          queuedAt: Date.now(),
        });
        notifyQueueChanged();
      };
      try {
        const res = await saveExpense(draft);
        if (res?.authExpired && !initial) {
          // Signed out: keep it, sign in, and it syncs on its own afterwards.
          keepOnPhone();
          router.push(`/login?reason=signed-out&next=${encodeURIComponent(`/groups/${groupId}`)}`);
        } else if (res?.error) {
          setError(res.error);
        }
      } catch (e) {
        if (!isNetworkError(e)) throw e; // includes Next's redirect after a successful save
        if (initial) {
          setError("You're offline. Editing needs a connection; try again when you're back online.");
          return;
        }
        // No signal: keep it on this phone and send it later (the banner shows it).
        keepOnPhone();
        router.push(`/groups/${groupId}`);
      }
    });
  }

  const input =
    "w-full rounded-xl border border-line bg-surface px-4 py-3 outline-none placeholder:text-muted focus:border-accent";

  return (
    <form onSubmit={submit} className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-[1fr_180px]">
        <div>
          <label htmlFor="title" className="text-sm text-muted">What was it for?</label>
          <input id="title" required maxLength={80} autoFocus={!initial} placeholder="Dinner at Social"
            value={title} onChange={(e) => setTitle(e.target.value)} className={`mt-2 ${input}`} />
        </div>
        <div>
          <label htmlFor="amount" className="text-sm text-muted">Amount</label>
          <div className="relative mt-2">
            <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted">₹</span>
            <input id="amount" required inputMode="decimal" placeholder="0" value={amount} disabled={moneyLocked}
              onChange={(e) => setAmount(e.target.value)} className={`${input} pl-8 text-lg font-semibold`} />
          </div>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="paidBy" className="text-sm text-muted">Paid by</label>
          <select id="paidBy" value={paidBy} disabled={moneyLocked} onChange={(e) => setPaidBy(e.target.value)} className={`mt-2 ${input} disabled:opacity-60`}>
            {members.map((m) => (
              <option key={m.id} value={m.id}>{m.id === me ? `${m.name} (you)` : m.name}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="spentAt" className="text-sm text-muted">Date</label>
          <input id="spentAt" type="date" required value={spentAt} max={today()}
            onChange={(e) => setSpentAt(e.target.value)} className={`mt-2 ${input}`} />
        </div>
      </div>

      <fieldset>
        <legend className="text-sm text-muted">Category</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {CATEGORIES.map(({ id, label, icon: Icon }) => (
            <button key={id} type="button" aria-pressed={category === id} onClick={() => setCategory(id)}
              className={`flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm transition ${
                category === id ? "bg-accent text-accent-fg" : "bg-surface text-muted hover:text-fg"
              }`}>
              <Icon className="size-4" /> {label}
            </button>
          ))}
        </div>
      </fieldset>

      {moneyLocked && (
        <p role="note" className="rounded-xl bg-surface-2 px-4 py-3 text-sm">
          <span className="font-semibold">Amount, payer and split are locked.</span>{" "}
          <span className="text-muted">
            {formerNames.join(" and ")} {formerNames.length === 1 ? "has" : "have"} left the group, so their share
            can&apos;t change. You can still edit the description, category, date, note and receipt. To change the
            money, delete this expense and add a new one.
          </span>
        </p>
      )}

      <fieldset disabled={moneyLocked} className="min-w-0 rounded-card bg-surface p-4 disabled:opacity-70">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <legend className="font-semibold">Split</legend>
          <div role="tablist" className="flex rounded-xl bg-surface-2 p-1">
            {SPLIT_TABS.map((t) => (
              <button key={t.id} type="button" role="tab" aria-selected={splitType === t.id}
                onClick={() => setSplitType(t.id)}
                className={`rounded-lg px-3 py-1.5 text-sm transition ${
                  splitType === t.id ? "bg-bg text-fg" : "text-muted hover:text-fg"
                }`}>
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <ul className="mt-4 space-y-2">
          {members.map((m) => {
            const share = (preview.shares as Record<string, number>)[m.id];
            return (
              <li key={m.id} className="flex items-center gap-3">
                {splitType === "equal" ? (
                  <input type="checkbox" aria-label={`Include ${m.name}`} checked={fields.included[m.id]}
                    onChange={(e) => setFields((f) => ({ ...f, included: { ...f.included, [m.id]: e.target.checked } }))}
                    className="size-4 accent-[var(--color-accent)]" />
                ) : null}
                <Avatar name={m.name} />
                <span className="min-w-0 flex-1 truncate text-sm">
                  {m.name}{m.id === me && <span className="text-muted"> (you)</span>}
                  {m.former && <span className="text-xs text-muted"> · left the group</span>}
                </span>
                {splitType !== "equal" && (
                  <div className="relative w-28">
                    {splitType === "exact" && <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-muted">₹</span>}
                    <input aria-label={`${m.name} ${splitType}`} inputMode={splitType === "shares" ? "numeric" : "decimal"}
                      placeholder="0" value={fields[splitType][m.id]}
                      onChange={(e) => setField(splitType, m.id, e.target.value)}
                      className={`w-full rounded-lg border border-line bg-surface-2 py-2 text-right text-sm outline-none focus:border-accent ${
                        splitType === "exact" ? "pr-3 pl-6" : "pr-7 pl-3"
                      }`} />
                    {splitType === "percent" && <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-muted">%</span>}
                    {splitType === "shares" && <span className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 text-xs text-muted">×</span>}
                  </div>
                )}
                <span className="w-24 text-right text-sm tabular-nums text-muted">
                  {share !== undefined ? formatPaise(share) : "—"}
                </span>
              </li>
            );
          })}
        </ul>
        {(remaining || (preview.error && amount)) && (
          <p className="mt-3 text-right text-sm text-negative">{remaining ?? preview.error}</p>
        )}
      </fieldset>

      <div>
        <label htmlFor="note" className="text-sm text-muted">Note (optional)</label>
        <textarea id="note" maxLength={500} rows={2} value={note} onChange={(e) => setNote(e.target.value)}
          className={`mt-2 ${input} resize-none`} />
      </div>

      <ReceiptField groupId={groupId} value={receiptPath} onChange={setReceiptPath} />

      {error && <p role="alert" className="text-sm text-negative">{error}</p>}

      <button disabled={pending}
        className="w-full rounded-xl bg-accent px-4 py-3 font-semibold text-accent-fg disabled:opacity-60">
        {pending ? "Saving…" : initial ? "Save changes" : "Add expense"}
      </button>
    </form>
  );
}

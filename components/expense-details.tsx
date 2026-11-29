import { Lock } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { ReceiptView } from "@/components/receipt-view";
import { CATEGORIES, categoryIcon } from "@/lib/categories";
import type { ExpenseRow } from "@/lib/expense-math";
import { bpToInput, formatPaise } from "@/lib/money";

const SPLIT_LABEL = { equal: "Split equally", exact: "Exact amounts", percent: "By percentage", shares: "By shares" };
const dateFmt = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "long", year: "numeric" });

/** Read-only view of an expense, for members who aren't allowed to edit it. */
export function ExpenseDetails({
  expense,
  names,
  me,
  ownerName,
  ownerId,
  status,
}: {
  expense: ExpenseRow;
  names: Map<string, string>;
  me: string;
  ownerName: string;
  ownerId?: string;
  /** "Paid back" card, shown right after the summary. */
  status?: React.ReactNode;
}) {
  const Icon = categoryIcon(expense.category);
  const nameOf = (id: string) => (id === me ? "You" : names.get(id) ?? "Someone");
  const category = CATEGORIES.find((c) => c.id === expense.category)?.label ?? "Other";

  return (
    <div className="space-y-4">
      <section className="rounded-card bg-surface p-5">
        <div className="flex items-start gap-4">
          <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-surface-2">
            <Icon className="size-5 text-accent" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-xl font-bold">{expense.title}</p>
            <p className="text-sm text-muted">
              {category} · {dateFmt.format(new Date(expense.spentAt))}
            </p>
          </div>
          <p className="text-xl font-bold tabular-nums">{formatPaise(expense.amountPaise)}</p>
        </div>
        <p className="mt-4 text-sm">
          <span className="font-medium">{nameOf(expense.paidBy)}</span>
          <span className="text-muted"> paid · {SPLIT_LABEL[expense.splitType]}</span>
        </p>
      </section>

      {status}

      <section className="rounded-card bg-surface p-5">
        <p className="font-semibold">Split</p>
        <ul className="mt-3 space-y-3">
          {expense.splits.map((s) => (
            <li key={s.userId} className="flex items-center gap-3">
              <Avatar name={names.get(s.userId) ?? "?"} />
              <span className="min-w-0 flex-1 truncate text-sm">
                {nameOf(s.userId)}
                {expense.splitType === "percent" && s.weight !== null && (
                  <span className="text-muted"> · {bpToInput(s.weight)}%</span>
                )}
                {expense.splitType === "shares" && s.weight !== null && (
                  <span className="text-muted"> · {s.weight}×</span>
                )}
              </span>
              <span className="text-sm tabular-nums">{formatPaise(s.sharePaise)}</span>
            </li>
          ))}
        </ul>
      </section>

      {(expense.note || expense.receiptPath) && (
        <section className="space-y-3 rounded-card bg-surface p-5">
          {expense.note && <p className="text-sm whitespace-pre-wrap">{expense.note}</p>}
          {expense.receiptPath && <ReceiptView path={expense.receiptPath} />}
        </section>
      )}

      <p className="flex items-center justify-center gap-2 text-center text-xs text-muted">
        <Lock className="size-3.5" />
        {expense.paidBy === ownerId
          ? `Only ${ownerName} (who paid, and owns the group) can edit this.`
          : `Only ${names.get(expense.paidBy) ?? "the payer"} or ${ownerName} (group owner) can edit this.`}
      </p>
    </div>
  );
}

import Link from "next/link";
import { Paperclip } from "lucide-react";
import { categoryIcon } from "@/lib/categories";
import type { ExpenseRow } from "@/lib/data/expenses";
import { myDelta, shareProgress } from "@/lib/data/expenses";
import { formatPaise, formatSigned } from "@/lib/money";

const dateFmt = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short" });

export function ExpenseList({ expenses, me, groupId }: { expenses: ExpenseRow[]; me: string; groupId: string }) {
  return (
    <ul className="divide-y divide-line">
      {expenses.map((e) => {
        const Icon = categoryIcon(e.category);
        const delta = myDelta(e, me);
        const involved = e.paidBy === me || e.splits.some((s) => s.userId === me);
        const progress = shareProgress(e);
        return (
          <li key={e.id}>
            <Link href={`/groups/${groupId}/expenses/${e.id}`}
              className="-mx-2 flex items-center gap-3 rounded-xl px-2 py-3 transition hover:bg-surface-2">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-surface-2">
                <Icon className="size-4 text-accent" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1.5 truncate text-sm font-medium">
                  {e.title}
                  {e.receiptPath && <Paperclip aria-label="Has receipt" className="size-3 shrink-0 text-muted" />}
                </p>
                <p className="truncate text-xs text-muted">
                  {e.paidBy === me ? "You paid" : `${e.paidByName} paid`} · {dateFmt.format(new Date(e.spentAt))}
                </p>
                {progress.total > 0 && (
                  <p className={`text-xs ${progress.paid === progress.total ? "text-positive" : "text-muted"}`}>
                    {progress.paid === progress.total ? "✓ All paid back" : `${progress.paid} of ${progress.total} paid back`}
                  </p>
                )}
              </div>
              <div className="text-right">
                <p className="text-sm font-semibold tabular-nums">{formatPaise(e.amountPaise)}</p>
                <p className={`text-xs tabular-nums ${!involved || delta === 0 ? "text-muted" : delta > 0 ? "text-positive" : "text-negative"}`}>
                  {!involved ? "not involved" : delta === 0 ? "settled" : formatSigned(delta)}
                </p>
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

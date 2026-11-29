import Link from "next/link";
import { ArrowLeftRight, Pencil, Receipt, RotateCcw, Trash2, UserMinus, UserPlus, UserX, type LucideIcon } from "lucide-react";
import { describe, timeAgo, type ActivityItem } from "@/lib/activity-text";
import { formatPaise } from "@/lib/money";

const ICONS: Record<ActivityItem["kind"], LucideIcon> = {
  expense_added: Receipt,
  expense_edited: Pencil,
  expense_deleted: Trash2,
  expense_restored: RotateCcw,
  settlement_added: ArrowLeftRight,
  settlement_edited: Pencil,
  settlement_deleted: RotateCcw,
  member_joined: UserPlus,
  member_left: UserMinus,
  member_removed: UserX,
};

export function ActivityFeed({
  items,
  me,
  showGroup = true,
}: {
  items: ActivityItem[];
  me: string;
  showGroup?: boolean;
}) {
  if (items.length === 0) {
    return <p className="py-6 text-center text-sm text-muted">Nothing yet. It&apos;ll show up here.</p>;
  }
  return (
    <ul className="divide-y divide-line">
      {items.map((a) => {
        const Icon = ICONS[a.kind];
        const href =
          a.expenseId && a.kind !== "expense_deleted" ? `/groups/${a.groupId}/expenses/${a.expenseId}` : `/groups/${a.groupId}`;
        const money = a.amountPaise !== null && !a.kind.startsWith("member_");
        return (
          <li key={a.id}>
            <Link href={href} className="flex gap-3 py-3 transition hover:opacity-80">
              <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-surface-2">
                <Icon className="size-4 text-accent" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm">{describe(a, me)}</p>
                <p className="truncate text-xs text-muted">
                  {showGroup && `${a.groupName} · `}
                  {timeAgo(a.createdAt)}
                </p>
              </div>
              {money && (
                <p className={`text-sm tabular-nums ${a.kind.endsWith("deleted") ? "text-muted line-through" : ""}`}>
                  {formatPaise(a.amountPaise!)}
                </p>
              )}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

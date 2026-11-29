import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { ExpenseDetails } from "@/components/expense-details";
import { ExpenseForm } from "@/components/expense-form";
import { ShareStatus } from "@/components/share-status";
import { requireProfile } from "@/lib/auth";
import { getExpense } from "@/lib/data/expenses";
import { getGroup } from "@/lib/data/groups";
import { getNames } from "@/lib/data/profiles";
import { LiveGroup } from "../../live-group";
import { DeleteExpenseButton } from "./delete-button";

export default async function EditExpensePage({
  params,
}: {
  params: Promise<{ id: string; eid: string }>;
}) {
  const { id, eid } = await params;
  const uuid = /^[0-9a-f-]{36}$/i;
  if (!uuid.test(id) || !uuid.test(eid)) notFound();

  const [{ user }, group, expense] = await Promise.all([requireProfile(), getGroup(id), getExpense(eid)]);
  if (!group || !expense || expense.groupId !== group.id) notFound();

  const members = group.group_members.map((m) => ({ id: m.user_id, name: m.profiles?.name ?? "?" }));

  // Same rule as can_edit_expense() in the database, which is what actually enforces it.
  const owner = group.group_members.find((m) => m.role === "owner");
  const canEdit = expense.paidBy === user.id || owner?.user_id === user.id;
  // Include people in this expense who have since left the group.
  const nameOf = new Map([
    ...(await getNames([expense.paidBy, ...expense.splits.map((s) => s.userId)])),
    ...members.map((m) => [m.id, m.name] as const),
  ]);

  const status = (
    <ShareStatus
      groupId={group.id}
      expenseId={expense.id}
      payerId={expense.paidBy}
      payerName={nameOf.get(expense.paidBy) ?? expense.paidByName}
      shares={expense.splits.map((s) => ({
        userId: s.userId,
        name: nameOf.get(s.userId) ?? "Someone",
        sharePaise: s.sharePaise,
        payment: expense.sharePayments[s.userId] ?? null,
      }))}
      me={user.id}
    />
  );

  if (!canEdit) {
    return (
      <div className="mx-auto max-w-2xl">
        <LiveGroup groupId={group.id} />
        <Link href={`/groups/${group.id}`} className="inline-flex items-center gap-1 text-sm text-muted hover:text-fg">
          <ArrowLeft className="size-4" /> {group.name}
        </Link>
        <h1 className="mt-4 mb-8 text-3xl font-bold tracking-tight">Expense</h1>
        <ExpenseDetails
          expense={expense}
          names={nameOf}
          me={user.id}
          ownerName={owner?.profiles?.name ?? "the owner"}
          ownerId={owner?.user_id}
          status={status}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl">
        <LiveGroup groupId={group.id} />
      <Link href={`/groups/${group.id}`} className="inline-flex items-center gap-1 text-sm text-muted hover:text-fg">
        <ArrowLeft className="size-4" /> {group.name}
      </Link>
      <div className="mt-4 mb-8 flex items-center justify-between gap-4">
        <h1 className="text-3xl font-bold tracking-tight">Edit expense</h1>
        <DeleteExpenseButton groupId={group.id} expenseId={expense.id} />
      </div>
      <div className="mb-8">{status}</div>
      <ExpenseForm
        groupId={group.id}
        groupName={group.name}
        members={[
          ...members,
          // People in this expense who have since left (shown, but their share can't change).
          ...[...new Set([expense.paidBy, ...expense.splits.map((s) => s.userId)])]
            .filter((id) => !members.some((m) => m.id === id))
            .map((id) => ({ id, name: nameOf.get(id) ?? "Someone", former: true })),
        ]}
        me={user.id}
        initial={{
          expenseId: expense.id,
          title: expense.title,
          amountPaise: expense.amountPaise,
          paidBy: expense.paidBy,
          splitType: expense.splitType,
          category: expense.category,
          spentAt: expense.spentAt,
          note: expense.note,
          receiptPath: expense.receiptPath,
          splits: expense.splits,
        }}
      />
    </div>
  );
}

import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { ExpenseForm } from "@/components/expense-form";
import { requireProfile } from "@/lib/auth";
import { getExpense } from "@/lib/data/expenses";
import { getGroup } from "@/lib/data/groups";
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

  return (
    <div className="mx-auto max-w-2xl">
      <Link href={`/groups/${group.id}`} className="inline-flex items-center gap-1 text-sm text-muted hover:text-fg">
        <ArrowLeft className="size-4" /> {group.name}
      </Link>
      <div className="mt-4 mb-8 flex items-center justify-between gap-4">
        <h1 className="text-3xl font-bold tracking-tight">Edit expense</h1>
        <DeleteExpenseButton groupId={group.id} expenseId={expense.id} />
      </div>
      <ExpenseForm
        groupId={group.id}
        members={members}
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

import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Plus, Receipt } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { requireProfile } from "@/lib/auth";
import { ExpenseList } from "@/components/expense-list";
import { listGroupExpenses } from "@/lib/data/expenses";
import { getGroup } from "@/lib/data/groups";
import { InviteCard } from "./invite-card";
import { LiveGroup } from "./live-group";
import { UndoDeleteBanner } from "./undo-banner";

export default async function GroupPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ deleted?: string }>;
}) {
  const { id } = await params;
  const { deleted } = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const [{ user }, group, expenses] = await Promise.all([requireProfile(), getGroup(id), listGroupExpenses(id)]);
  if (!group) notFound();

  const me = group.group_members.find((m) => m.user_id === user.id);
  const count = group.group_members.length;

  return (
    <div>
      <LiveGroup groupId={group.id} />
      {deleted && /^[0-9a-f-]{36}$/i.test(deleted) && <UndoDeleteBanner groupId={group.id} expenseId={deleted} />}
      <Link href="/groups" className="inline-flex items-center gap-1 text-sm text-muted hover:text-fg">
        <ArrowLeft className="size-4" /> Groups
      </Link>

      <div className="mt-4 flex flex-wrap items-center gap-4">
        <span className="grid size-14 place-items-center rounded-2xl bg-surface text-3xl">{group.icon}</span>
        <div className="min-w-0">
          <h1 className="truncate text-3xl font-bold tracking-tight">{group.name}</h1>
          <p className="text-sm text-muted">
            {count} {count === 1 ? "friend" : "friends"}
          </p>
        </div>
        <Link
          href={`/groups/${group.id}/expenses/new`}
          className="ml-auto flex items-center gap-2 rounded-xl bg-accent px-4 py-2.5 font-semibold text-accent-fg"
        >
          <Plus className="size-4" /> Add expense
        </Link>
      </div>

      <div className="mt-8 grid gap-4 lg:grid-cols-[2fr_1fr]">
        {expenses.length === 0 ? (
          <section className="self-start rounded-card bg-surface p-8 text-center">
            <Receipt className="mx-auto size-8 text-muted" />
            <p className="mt-3 font-semibold">No expenses yet</p>
            <p className="mt-1 text-sm text-muted">
              {count === 1
                ? "Invite your friends, then add the first expense."
                : "Add the first one. Someone always pays for the cab."}
            </p>
          </section>
        ) : (
          <section className="self-start rounded-card bg-surface p-5">
            <p className="mb-2 font-semibold">Expenses</p>
            <ExpenseList expenses={expenses} me={user.id} groupId={group.id} />
          </section>
        )}

        <div className="space-y-4">
          <InviteCard
            groupId={group.id}
            groupName={group.name}
            code={group.invite_code}
            isOwner={me?.role === "owner"}
          />
          <section className="rounded-card bg-surface p-5">
            <p className="font-semibold">Members</p>
            <ul className="mt-3 space-y-3">
              {group.group_members.map((m) => (
                <li key={m.user_id} className="flex items-center gap-3">
                  <Avatar name={m.profiles?.name ?? "?"} />
                  <span className="min-w-0 flex-1 truncate text-sm">
                    {m.profiles?.name}
                    {m.user_id === user.id && <span className="text-muted"> (you)</span>}
                  </span>
                  {m.role === "owner" && <span className="text-xs text-muted">owner</span>}
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}

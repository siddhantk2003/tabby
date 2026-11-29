import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Download, Pencil, PieChart, Plus, Receipt } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { requireProfile } from "@/lib/auth";
import { FilterableExpenseList } from "@/components/filterable-expense-list";
import { getGroupBalances } from "@/lib/data/balances";
import { listGroupExpenses } from "@/lib/data/expenses";
import { formatPaise } from "@/lib/money";
import { getGroup } from "@/lib/data/groups";
import { InviteCard } from "./invite-card";
import { LeaveGroupButton } from "./leave-button";
import { RemoveMemberButton } from "./remove-member-button";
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

  const [{ user }, group, expenses, balances] = await Promise.all([
    requireProfile(),
    getGroup(id),
    listGroupExpenses(id),
    getGroupBalances(id),
  ]);
  if (!group) notFound();

  const me = group.group_members.find((m) => m.user_id === user.id);
  const count = group.group_members.length;
  const netOf = new Map(balances.map((b) => [b.userId, b.netPaise]));
  const myNet = netOf.get(user.id) ?? 0;
  // Creditors first, then debtors, then settled; you stay in that order too.
  const rows = [...group.group_members].sort((a, b) => (netOf.get(b.user_id) ?? 0) - (netOf.get(a.user_id) ?? 0));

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
          <div className="flex items-center gap-2">
            <h1 className="truncate text-3xl font-bold tracking-tight">{group.name}</h1>
            <Link
              href={`/groups/${group.id}/edit`}
              aria-label="Edit group"
              className="grid size-8 shrink-0 place-items-center rounded-lg text-muted hover:bg-surface hover:text-fg"
            >
              <Pencil className="size-4" />
            </Link>
          </div>
          <p className="text-sm text-muted">
            {count} {count === 1 ? "friend" : "friends"}
            {myNet !== 0 && (
              <>
                {" · "}
                <span className={myNet > 0 ? "text-positive" : "text-negative"}>
                  {myNet > 0 ? `you're owed ${formatPaise(myNet)}` : `you owe ${formatPaise(-myNet)}`}
                </span>
              </>
            )}
          </p>
        </div>
        <Link
          href={`/groups/${group.id}/expenses/new`}
          className="ml-auto flex items-center gap-2 rounded-xl bg-accent px-4 py-2.5 font-semibold text-accent-fg"
        >
          <Plus className="size-4" /> Add expense
        </Link>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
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
            <FilterableExpenseList
              expenses={expenses}
              me={user.id}
              groupId={group.id}
              people={group.group_members.map((m) => ({ id: m.user_id, name: m.profiles?.name ?? "Someone" }))}
            />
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
            <p className="font-semibold">Balances</p>
            <ul className="mt-3 space-y-3">
              {rows.map((m) => {
                const net = netOf.get(m.user_id) ?? 0;
                return (
                  <li key={m.user_id} className="flex items-center gap-3">
                    <Avatar name={m.profiles?.name ?? "?"} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm">
                        {m.profiles?.name}
                        {m.user_id === user.id && <span className="text-muted"> (you)</span>}
                      </p>
                      {m.role === "owner" && <p className="text-xs text-muted">owner</p>}
                    </div>
                    {me?.role === "owner" && m.user_id !== user.id && net === 0 && (
                      <RemoveMemberButton groupId={group.id} userId={m.user_id} name={m.profiles?.name ?? "them"} />
                    )}
                    <div className="text-right">
                      <p className="text-xs text-muted">{net > 0 ? "gets back" : net < 0 ? "owes" : "settled up"}</p>
                      {net !== 0 && (
                        <p className={`text-sm font-semibold tabular-nums ${net > 0 ? "text-positive" : "text-negative"}`}>
                          {formatPaise(Math.abs(net))}
                        </p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
          {balances.some((b) => b.netPaise !== 0) && (
            <Link
              href={`/groups/${group.id}/settle`}
              className="block rounded-xl bg-surface-2 px-4 py-3 text-center text-sm font-semibold hover:text-accent"
            >
              Settle up
            </Link>
          )}
          {expenses.length > 0 && (
            <div className="grid grid-cols-2 gap-2">
              <Link
                href={`/groups/${group.id}/summary`}
                className="flex items-center justify-center gap-2 rounded-xl bg-surface px-3 py-2.5 text-sm hover:text-accent"
              >
                <PieChart className="size-4" /> Summary
              </Link>
              <a
                href={`/groups/${group.id}/export`}
                download
                className="flex items-center justify-center gap-2 rounded-xl bg-surface px-3 py-2.5 text-sm hover:text-accent"
              >
                <Download className="size-4" /> Export CSV
              </a>
            </div>
          )}
          <LeaveGroupButton groupId={group.id} myNet={myNet} />
        </div>
      </div>
    </div>
  );
}

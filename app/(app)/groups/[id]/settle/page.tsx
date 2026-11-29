import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, PartyPopper, Sparkles } from "lucide-react";
import { requireProfile } from "@/lib/auth";
import { getGroupBalances } from "@/lib/data/balances";
import { listGroupExpenses } from "@/lib/data/expenses";
import { getGroup } from "@/lib/data/groups";
import { getNames } from "@/lib/data/profiles";
import { listGroupSettlements } from "@/lib/data/settlements";
import { capToOwed, debtsByPair, suggestTransfers, unpaidShares } from "@/lib/settle";
import { ExpenseByExpense } from "./expense-by-expense";
import { LiveGroup } from "../live-group";
import { TransferRow } from "./transfer-row";
import { PaymentRow } from "./payment-row";


export default async function SettlePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ mode?: string }>;
}) {
  const { id } = await params;
  const mode = (await searchParams).mode === "expense" ? "expense" : "smart";
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const [{ user }, group, balances, payments, expenses] = await Promise.all([
    requireProfile(),
    getGroup(id),
    getGroupBalances(id),
    listGroupSettlements(id),
    listGroupExpenses(id),
  ]);
  if (!group) notFound();

  const people = new Map(
    group.group_members.map((m) => [
      m.user_id,
      { id: m.user_id, name: m.profiles?.name ?? "Someone", upiId: m.profiles?.upi_id ?? null },
    ]),
  );
  // People in old payments may have left; fetch their names too.
  const former = await getNames(payments.flatMap((p) => [p.fromUser, p.toUser]).filter((u) => !people.has(u)));
  const nameOf = (uid: string) =>
    uid === user.id ? "You" : people.get(uid)?.name ?? former.get(uid) ?? "Someone";

  const transfers = suggestTransfers(balances);
  const pairs = debtsByPair(unpaidShares(expenses));
  const individualCount = pairs.reduce((n, p) => n + p.items.length, 0);
  // Only ask me to pay, expense by expense, what I actually still owe overall (lump payments and
  // what others owe me can cover some shares). Oldest first; the rest is shown as covered.
  const myNet = balances.find((b) => b.userId === user.id)?.netPaise ?? 0;
  const myDebts = pairs.filter((p) => p.from === user.id).flatMap((p) => p.items);
  const capped = capToOwed(myDebts, -myNet);
  const tab = (m: "smart" | "expense", label: string) => (
    <Link
      href={`/groups/${group.id}/settle${m === "expense" ? "?mode=expense" : ""}`}
      replace
      scroll={false}
      aria-current={mode === m ? "page" : undefined}
      className={`flex-1 rounded-lg px-3 py-2 text-center text-sm transition ${
        mode === m ? "bg-bg font-semibold text-fg" : "text-muted hover:text-fg"
      }`}
    >
      {label}
    </Link>
  );
  // Show the ones that involve me first.
  transfers.sort((a, b) => Number(b.from === user.id || b.to === user.id) - Number(a.from === user.id || a.to === user.id));

  return (
    <div className="mx-auto max-w-2xl">
      <LiveGroup groupId={group.id} />
      <Link href={`/groups/${group.id}`} className="inline-flex items-center gap-1 text-sm text-muted hover:text-fg">
        <ArrowLeft className="size-4" /> {group.name}
      </Link>
      <h1 className="mt-4 text-3xl font-bold tracking-tight">Settle up</h1>

      <nav aria-label="Settle up mode" className="mt-6 flex rounded-xl bg-surface p-1">
        {tab("smart", "Smart settle")}
        {tab("expense", "Expense by expense")}
      </nav>

      {transfers.length > 0 && individualCount > transfers.length && (
        <p className="mt-3 flex items-center gap-2 rounded-xl bg-accent/10 px-3 py-2 text-sm">
          <Sparkles className="size-4 shrink-0 text-accent" />
          <span>
            Smart settle needs <b>{transfers.length}</b> {transfers.length === 1 ? "payment" : "payments"} instead of{" "}
            <b>{individualCount}</b> expense by expense.
          </span>
        </p>
      )}

      <p className="mt-4 mb-6 text-sm text-muted">
        {mode === "smart"
          ? "Everyone's balances are netted out, so the group settles in the fewest payments. Some may go to someone you didn't owe directly; it all evens out. These payments don't tick off individual expenses."
          : "Pay back each expense to the person who paid for it. Each one is ticked off on its expense."}
      </p>

      {mode === "expense" ? (
        <ExpenseByExpense
          groupId={group.id}
          groupName={group.name}
          pairs={pairs}
          people={Object.fromEntries(people)}
          me={user.id}
          payableIds={capped.payable.map((d) => d.expenseId)}
          leftoverPaise={capped.leftoverPaise}
          coveredCount={capped.covered.length}
        />
      ) : transfers.length === 0 ? (
        <div className="rounded-card bg-surface p-8 text-center">
          <PartyPopper className="mx-auto size-8 text-accent" />
          <p className="mt-3 font-semibold">Everyone&apos;s settled up</p>
          <p className="mt-1 text-sm text-muted">Split the bill. Not the friendship.</p>
        </div>
      ) : (
        <ul className="space-y-3">
          {transfers.map((t) => (
            <TransferRow
              key={`${t.from}-${t.to}-${t.amountPaise}`}
              groupId={group.id}
              groupName={group.name}
              from={people.get(t.from) ?? { id: t.from, name: "Someone", upiId: null }}
              to={people.get(t.to) ?? { id: t.to, name: "Someone", upiId: null }}
              amountPaise={t.amountPaise}
              me={user.id}
            />
          ))}
        </ul>
      )}

      {payments.length > 0 && (
        <section className="mt-10">
          <h2 className="text-lg font-bold tracking-tight">Recorded payments</h2>
          <ul className="mt-3 divide-y divide-line rounded-card bg-surface px-4">
            {payments.map((p) => (
              <PaymentRow
                key={p.id}
                groupId={group.id}
                payment={p}
                fromLabel={nameOf(p.fromUser)}
                toLabel={p.toUser === user.id ? "you" : nameOf(p.toUser)}
                toName={people.get(p.toUser)?.name ?? former.get(p.toUser) ?? "They"}
                iSent={p.fromUser === user.id}
                iReceived={p.toUser === user.id}
              />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

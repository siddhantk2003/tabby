import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, PartyPopper } from "lucide-react";
import { requireProfile } from "@/lib/auth";
import { getGroupBalances } from "@/lib/data/balances";
import { getGroup } from "@/lib/data/groups";
import { listGroupSettlements } from "@/lib/data/settlements";
import { formatPaise } from "@/lib/money";
import { suggestTransfers } from "@/lib/settle";
import { LiveGroup } from "../live-group";
import { TransferRow } from "./transfer-row";
import { UndoPaymentButton } from "./undo-payment";

const when = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short" });

export default async function SettlePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const [{ user }, group, balances, payments] = await Promise.all([
    requireProfile(),
    getGroup(id),
    getGroupBalances(id),
    listGroupSettlements(id),
  ]);
  if (!group) notFound();

  const people = new Map(
    group.group_members.map((m) => [
      m.user_id,
      { id: m.user_id, name: m.profiles?.name ?? "Someone", upiId: m.profiles?.upi_id ?? null },
    ]),
  );
  const nameOf = (uid: string) => (uid === user.id ? "You" : people.get(uid)?.name ?? "Someone");

  const transfers = suggestTransfers(balances);
  // Show the ones that involve me first.
  transfers.sort((a, b) => Number(b.from === user.id || b.to === user.id) - Number(a.from === user.id || a.to === user.id));

  return (
    <div className="mx-auto max-w-2xl">
      <LiveGroup groupId={group.id} />
      <Link href={`/groups/${group.id}`} className="inline-flex items-center gap-1 text-sm text-muted hover:text-fg">
        <ArrowLeft className="size-4" /> {group.name}
      </Link>
      <h1 className="mt-4 text-3xl font-bold tracking-tight">Settle up</h1>
      <p className="mt-1 mb-8 text-muted">
        The fewest payments that get everyone back to zero. Pay any way you like, then record it here.
      </p>

      {transfers.length === 0 ? (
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
              <li key={p.id} className="flex items-center gap-3 py-3 text-sm">
                <p className="min-w-0 flex-1">
                  {nameOf(p.fromUser)} paid {p.toUser === user.id ? "you" : nameOf(p.toUser)}
                  <span className="text-muted"> · {when.format(new Date(p.createdAt))}</span>
                </p>
                <p className="font-semibold tabular-nums">{formatPaise(p.amountPaise)}</p>
                {(p.fromUser === user.id || p.toUser === user.id) && (
                  <UndoPaymentButton groupId={group.id} settlementId={p.id} />
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

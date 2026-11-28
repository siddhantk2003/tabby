import Link from "next/link";
import { Users } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { requireProfile } from "@/lib/auth";
import { getAllMyGroupNets } from "@/lib/data/balances";
import { listMyGroups } from "@/lib/data/groups";
import { formatPaise } from "@/lib/money";
import { friendBalances } from "@/lib/settle";
import { createClient } from "@/lib/supabase/server";
import { LiveOverview } from "../live-overview";

export default async function FriendsPage() {
  const { user } = await requireProfile();
  const [groups, nets] = await Promise.all([listMyGroups(), getAllMyGroupNets()]);
  const groupName = new Map(groups.map((g) => [g.id, g.name]));
  const activeNets = nets.filter((n) => groupName.has(n.groupId)); // skip archived groups

  // Everyone I share a group with (RLS: profiles are visible to groupmates).
  const supabase = await createClient();
  const { data: people } = await supabase.from("profiles").select("id, name").neq("id", user.id).order("name");
  const balances = new Map(friendBalances(activeNets, user.id).map((b) => [b.friendId, b]));

  const friends = (people ?? [])
    .map((p) => ({ ...p, balance: balances.get(p.id) }))
    .sort((a, b) => Math.abs(b.balance?.netPaise ?? 0) - Math.abs(a.balance?.netPaise ?? 0) || a.name.localeCompare(b.name));

  return (
    <div className="mx-auto max-w-2xl">
      <LiveOverview />
      <h1 className="text-3xl font-bold tracking-tight">Friends</h1>
      <p className="mt-1 mb-6 text-muted">Who you owe and who owes you, across all your groups.</p>

      {friends.length === 0 ? (
        <div className="rounded-card bg-surface p-8 text-center">
          <Users className="mx-auto size-8 text-muted" />
          <p className="mt-3 font-semibold">No friends here yet</p>
          <p className="mt-1 text-sm text-muted">Invite people to a group and they&apos;ll show up here.</p>
          <Link href="/groups" className="mt-4 inline-block rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-accent-fg">
            Go to groups
          </Link>
        </div>
      ) : (
        <ul className="space-y-2">
          {friends.map((f) => {
            const net = f.balance?.netPaise ?? 0;
            return (
              <li key={f.id} className="rounded-card bg-surface p-4">
                <div className="flex items-center gap-3">
                  <Avatar name={f.name} />
                  <p className="min-w-0 flex-1 truncate font-medium">{f.name}</p>
                  <div className="text-right">
                    <p className="text-xs text-muted">{net > 0 ? "owes you" : net < 0 ? "you owe" : "settled up"}</p>
                    {net !== 0 && (
                      <p className={`font-semibold tabular-nums ${net > 0 ? "text-positive" : "text-negative"}`}>
                        {formatPaise(Math.abs(net))}
                      </p>
                    )}
                  </div>
                </div>
                {f.balance && f.balance.byGroup.length > 0 && (
                  <ul className="mt-3 space-y-1 border-t border-line pt-3">
                    {f.balance.byGroup.map((g) => (
                      <li key={g.groupId}>
                        <Link href={`/groups/${g.groupId}/settle`} className="flex justify-between text-xs text-muted hover:text-fg">
                          <span>{groupName.get(g.groupId)}</span>
                          <span className="tabular-nums">
                            {g.netPaise > 0 ? `owes you ${formatPaise(g.netPaise)}` : `you owe ${formatPaise(-g.netPaise)}`}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

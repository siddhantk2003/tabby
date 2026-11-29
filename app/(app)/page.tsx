import Link from "next/link";
import { Plus, Sparkles, Wallet } from "lucide-react";
import { ActivityFeed } from "@/components/activity-feed";
import { Avatar } from "@/components/avatar";
import { GroupGrid } from "@/components/group-card";
import { requireProfile } from "@/lib/auth";
import { listActivity } from "@/lib/data/activity";
import { getMySummary } from "@/lib/data/balances";
import { listRecentExpenses, myDelta } from "@/lib/data/expenses";
import { listMyGroups } from "@/lib/data/groups";
import { categoryIcon } from "@/lib/categories";
import { formatPaise, formatSigned } from "@/lib/money";
import { WarmOfflinePages } from "@/components/warm-offline-pages";
import { LiveOverview } from "./live-overview";

function startOfMonth() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`;
}

function heroLine(net: number, hasGroups: boolean) {
  if (!hasGroups) return "All settled. Start a group to get going.";
  if (net > 0) return "Looking good. You're owed more than you owe.";
  if (net < 0) return "You owe a little. Settle up when you can.";
  return "All settled up. Nice.";
}

export default async function OverviewPage() {
  const { user, profile } = await requireProfile();
  const [groups, summary, recent, latest] = await Promise.all([
    listMyGroups(),
    getMySummary(),
    listRecentExpenses(startOfMonth()),
    listActivity({ limit: 6 }),
  ]);
  const firstName = profile.name.split(" ")[0];

  return (
    <div>
      <LiveOverview />
      <WarmOfflinePages
        urls={[
          "/",
          "/groups",
          "/activity",
          "/friends",
          "/expenses/new",
          ...groups.flatMap((g) => [`/groups/${g.id}`, `/groups/${g.id}/expenses/new`, `/groups/${g.id}/settle`]),
        ]}
      />
      <div className="flex items-center justify-between">
        <p className="text-xs tracking-widest text-muted uppercase">
          Your money, minus the drama
        </p>
        <Link href="/profile" aria-label="Profile" className="md:hidden">
          <Avatar name={profile.name} />
        </Link>
      </div>
      <div className="mt-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            Hey, {firstName}
          </h1>
          <p className="mt-1 text-muted">
            Big plans. Small tabs. Let&apos;s keep it that way.
          </p>
        </div>
        <Link
          href="/expenses/new"
          className="hidden items-center gap-2 rounded-xl bg-accent px-4 py-2.5 font-semibold text-accent-fg md:flex"
        >
          <Plus className="size-4" /> Add expense
        </Link>
      </div>

      <section className="mt-8 grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="relative rounded-card bg-highlight p-6 text-highlight-fg">
          <Wallet className="absolute top-6 right-6 size-5 opacity-70" />
          <p className="text-sm">Your total balance</p>
          <p className="mt-3 text-4xl font-bold tabular-nums">
            {formatSigned(summary.net).replace(/^([+–])/, "$1 ")}
          </p>
          <p className="mt-3 text-sm opacity-70">
            {heroLine(summary.net, groups.length > 0)}
          </p>
        </div>
        <div className="grid gap-4">
          <div className="flex items-center gap-4 rounded-card bg-surface p-5">
            <span className="text-xl text-positive">+</span>
            <div>
              <p className="text-xs text-muted">You&apos;re owed</p>
              <p className="mt-1 text-2xl font-bold tabular-nums">
                {formatPaise(summary.owedToMe)}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-4 rounded-card bg-surface p-5">
            <span className="text-xl text-negative">–</span>
            <div>
              <p className="text-xs text-muted">You owe</p>
              <p className="mt-1 text-2xl font-bold tabular-nums">
                {formatPaise(summary.iOwe)}
              </p>
            </div>
          </div>
        </div>
      </section>

      <div className="mt-10 grid grid-cols-1 gap-8 xl:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0">
          <section>
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold tracking-tight">Your groups</h2>
              <Link
                href="/groups/new"
                className="rounded-lg bg-accent/15 px-3 py-1.5 text-xs font-semibold text-accent"
              >
                New group
              </Link>
            </div>
            <div className="mt-4">
              <GroupGrid groups={groups} />
            </div>
          </section>

          {recent.length > 0 && (
            <section className="mt-10">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold tracking-tight">
                  Recent expenses
                </h2>
                <span className="rounded-lg bg-surface px-3 py-1.5 text-xs text-muted">
                  This month
                </span>
              </div>
              <ul className="mt-4 space-y-2">
                {recent.map((e) => {
                  const Icon = categoryIcon(e.category);
                  const delta = myDelta(e, user.id);
                  return (
                    <li key={e.id}>
                      <Link
                        href={`/groups/${e.groupId}/expenses/${e.id}`}
                        className="flex items-center gap-3 rounded-card bg-surface p-4 transition hover:bg-surface-2"
                      >
                        <Icon className="size-5 shrink-0 text-accent" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium">
                            {e.title}
                          </p>
                          <p className="truncate text-xs text-muted">
                            {e.groupName} ·{" "}
                            {e.paidBy === user.id
                              ? "You paid"
                              : `${e.paidByName} paid`}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="text-sm font-semibold tabular-nums">
                            {formatPaise(e.amountPaise)}
                          </p>
                          {delta !== 0 && (
                            <p
                              className={`text-xs tabular-nums ${delta > 0 ? "text-positive" : "text-negative"}`}
                            >
                              {formatSigned(delta)}
                            </p>
                          )}
                        </div>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
        </div>

        <aside className="self-start rounded-card bg-surface p-5">
          <h2 className="text-xl font-bold tracking-tight">The latest</h2>
          <p className="mt-1 text-xs text-muted">
            A little recap of the good times.
          </p>
          <div className="mt-2">
            <ActivityFeed items={latest} me={user.id} />
          </div>
          <Link
            href="/activity"
            className="mt-2 block text-center text-xs text-muted hover:text-fg"
          >
            See all activity
          </Link>
          <div className="mt-4 border-t border-line pt-4">
            <Sparkles className="size-4 text-accent" />
            <p className="mt-2 text-sm font-semibold">
              Split the bill.
              <br />
              Not the friendship.
            </p>
            <p className="mt-1 text-xs text-muted">
              You make the memories. We&apos;ll do the math.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}

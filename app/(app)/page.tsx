import Link from "next/link";
import { Plus } from "lucide-react";
import { GroupGrid } from "@/components/group-card";
import { requireProfile } from "@/lib/auth";
import { listMyGroups } from "@/lib/data/groups";

export default async function OverviewPage() {
  const [{ profile }, groups] = await Promise.all([requireProfile(), listMyGroups()]);
  const firstName = profile.name.split(" ")[0];

  return (
    <div>
      <p className="text-xs tracking-widest text-muted uppercase">Your money, minus the drama</p>
      <div className="mt-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Hey, {firstName}</h1>
          <p className="mt-1 text-muted">Big plans. Small tabs. Let&apos;s keep it that way.</p>
        </div>
        <button
          disabled
          title="Coming in milestone 3"
          className="flex items-center gap-2 rounded-xl bg-accent px-4 py-2.5 font-semibold text-accent-fg disabled:opacity-60"
        >
          <Plus className="size-4" /> Add expense
        </button>
      </div>

      <section className="mt-8 grid gap-4 lg:grid-cols-[2fr_1fr]">
        <div className="rounded-card bg-highlight p-6 text-highlight-fg">
          <p className="text-sm">Your total balance</p>
          <p className="mt-3 text-4xl font-bold">₹0</p>
          <p className="mt-3 text-sm opacity-70">
            {groups.length ? "All settled up. Nice." : "All settled. Start a group to get going."}</p>
        </div>
        <div className="grid gap-4">
          <div className="rounded-card bg-surface p-5">
            <p className="text-xs text-muted">You&apos;re owed</p>
            <p className="mt-1 text-2xl font-bold">₹0</p>
          </div>
          <div className="rounded-card bg-surface p-5">
            <p className="text-xs text-muted">You owe</p>
            <p className="mt-1 text-2xl font-bold">₹0</p>
          </div>
        </div>
      </section>

      <section className="mt-10">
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
    </div>
  );
}

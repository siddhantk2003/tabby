import Link from "next/link";
import { initials } from "@/components/avatar";
import type { GroupSummary } from "@/lib/data/groups";
import { formatPaise } from "@/lib/money";

export function GroupCard({ group }: { group: GroupSummary }) {
  return (
    <Link
      href={`/groups/${group.id}`}
      className="block rounded-card bg-surface p-5 transition hover:bg-surface-2"
    >
      <span className="grid size-11 place-items-center rounded-xl bg-surface-2 text-xl">
        {group.icon}
      </span>
      <p className="mt-4 font-semibold">{group.name}</p>
      <p className="mt-0.5 text-xs text-muted">
        {group.memberCount} {group.memberCount === 1 ? "friend" : "friends"}
      </p>
      <div className="mt-4 flex items-end justify-between border-t border-line pt-4">
        <GroupNet net={group.myNet} />
        <span className="rounded-lg bg-surface-2 px-2 py-1 text-[10px] tracking-widest text-muted">
          {group.memberNames.slice(0, 4).map((n) => initials(n)[0]).join(" ")}
        </span>
      </div>
    </Link>
  );
}

export function GroupGrid({ groups }: { groups: GroupSummary[] }) {
  if (groups.length === 0) {
    return (
      <div className="rounded-card border border-dashed border-line p-8 text-center">
        <p className="font-semibold">No groups yet</p>
        <p className="mt-1 text-sm text-muted">Start one for your next trip and invite your friends.</p>
        <Link
          href="/groups/new"
          className="mt-4 inline-block rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-accent-fg"
        >
          New group
        </Link>
      </div>
    );
  }
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {groups.map((g) => (
        <GroupCard key={g.id} group={g} />
      ))}
    </div>
  );
}

function GroupNet({ net }: { net: number }) {
  if (net === 0) {
    return (
      <div>
        <p className="text-xs text-muted">balance</p>
        <p className="text-sm font-semibold text-muted">settled up</p>
      </div>
    );
  }
  return (
    <div>
      <p className="text-xs text-muted">{net > 0 ? "you\u2019re owed" : "you owe"}</p>
      <p className={`text-sm font-semibold tabular-nums ${net > 0 ? "text-positive" : "text-negative"}`}>
        {net > 0 ? "+" : "–"} {formatPaise(Math.abs(net))}
      </p>
    </div>
  );
}

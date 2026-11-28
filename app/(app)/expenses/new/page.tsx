import Link from "next/link";
import { redirect } from "next/navigation";
import { listMyGroups } from "@/lib/data/groups";

/** "Add expense" from outside a group: pick which group it's for. */
export default async function PickGroupPage() {
  const groups = await listMyGroups();
  if (groups.length === 1) redirect(`/groups/${groups[0]!.id}/expenses/new`);

  return (
    <div className="mx-auto max-w-md">
      <h1 className="text-3xl font-bold tracking-tight">Add expense</h1>
      <p className="mt-1 mb-6 text-muted">Which group is it for?</p>
      {groups.length === 0 ? (
        <div className="rounded-card bg-surface p-6 text-center">
          <p className="text-sm text-muted">You&apos;re not in any groups yet.</p>
          <Link href="/groups/new" className="mt-4 inline-block rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-accent-fg">
            New group
          </Link>
        </div>
      ) : (
        <ul className="space-y-2">
          {groups.map((g) => (
            <li key={g.id}>
              <Link href={`/groups/${g.id}/expenses/new`}
                className="flex items-center gap-3 rounded-card bg-surface p-4 transition hover:bg-surface-2">
                <span className="grid size-10 place-items-center rounded-xl bg-surface-2 text-xl">{g.icon}</span>
                <span className="font-medium">{g.name}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

import Link from "next/link";
import { Plus } from "lucide-react";
import { GroupGrid } from "@/components/group-card";
import { listMyGroups } from "@/lib/data/groups";

export default async function GroupsPage() {
  const groups = await listMyGroups();
  return (
    <div>
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-3xl font-bold tracking-tight">Your groups</h1>
        <Link
          href="/groups/new"
          className="flex items-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-accent-fg"
        >
          <Plus className="size-4" /> New group
        </Link>
      </div>
      <div className="mt-6">
        <GroupGrid groups={groups} />
      </div>
    </div>
  );
}

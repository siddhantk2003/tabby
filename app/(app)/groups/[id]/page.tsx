import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Receipt } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { requireProfile } from "@/lib/auth";
import { getGroup } from "@/lib/data/groups";
import { InviteCard } from "./invite-card";
import { LiveMembers } from "./live-members";

export default async function GroupPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const [{ user }, group] = await Promise.all([requireProfile(), getGroup(id)]);
  if (!group) notFound();

  const me = group.group_members.find((m) => m.user_id === user.id);
  const count = group.group_members.length;

  return (
    <div>
      <LiveMembers groupId={group.id} />
      <Link href="/groups" className="inline-flex items-center gap-1 text-sm text-muted hover:text-fg">
        <ArrowLeft className="size-4" /> Groups
      </Link>

      <div className="mt-4 flex items-center gap-4">
        <span className="grid size-14 place-items-center rounded-2xl bg-surface text-3xl">{group.icon}</span>
        <div className="min-w-0">
          <h1 className="truncate text-3xl font-bold tracking-tight">{group.name}</h1>
          <p className="text-sm text-muted">
            {count} {count === 1 ? "friend" : "friends"}
          </p>
        </div>
      </div>

      <div className="mt-8 grid gap-4 lg:grid-cols-[2fr_1fr]">
        <section className="rounded-card bg-surface p-8 text-center">
          <Receipt className="mx-auto size-8 text-muted" />
          <p className="mt-3 font-semibold">No expenses yet</p>
          <p className="mt-1 text-sm text-muted">
            {count === 1
              ? "Invite your friends first, then start adding expenses."
              : "Adding expenses is coming next."}
          </p>
        </section>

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

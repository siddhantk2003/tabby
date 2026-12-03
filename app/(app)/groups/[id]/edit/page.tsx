import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireProfile } from "@/lib/auth";
import { getGroupBalances } from "@/lib/data/balances";
import { getGroup } from "@/lib/data/groups";
import { EditGroupForm } from "./edit-group-form";
import { DeleteGroupButton } from "./delete-group-button";

export const metadata = { title: "Edit group · splityy" };

export default async function EditGroupPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const [{ user }, group, balances] = await Promise.all([requireProfile(), getGroup(id), getGroupBalances(id)]);
  if (!group) notFound();

  const isOwner = group.group_members.some((m) => m.user_id === user.id && m.role === "owner");
  const unsettled = balances.filter((b) => b.netPaise !== 0).length;

  return (
    <div className="mx-auto max-w-md">
      <Link href={`/groups/${group.id}`} className="inline-flex items-center gap-1 text-sm text-muted hover:text-fg">
        <ArrowLeft className="size-4" /> {group.name}
      </Link>
      <h1 className="mt-4 mb-8 text-3xl font-bold tracking-tight">Edit group</h1>

      <EditGroupForm groupId={group.id} name={group.name} icon={group.icon} />

      {isOwner && (
        <section className="mt-12 rounded-card border border-negative/30 p-5">
          <p className="font-semibold">Delete group</p>
          <p className="mt-1 text-sm text-muted">
            The group, its expenses and payments disappear for everyone, and its invite link stops working.
          </p>
          <div className="mt-4">
            {unsettled > 0 ? (
              <p className="text-sm text-muted">
                Everyone needs to be settled up first.{" "}
                <Link href={`/groups/${group.id}/settle`} className="text-accent">
                  Settle up
                </Link>
              </p>
            ) : (
              <DeleteGroupButton groupId={group.id} />
            )}
          </div>
        </section>
      )}
    </div>
  );
}

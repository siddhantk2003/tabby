import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { ExpenseForm } from "@/components/expense-form";
import { requireProfile } from "@/lib/auth";
import { getGroup } from "@/lib/data/groups";

export default async function NewExpensePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [{ user }, group] = await Promise.all([requireProfile(), getGroup(id)]);
  if (!group) notFound();
  const members = group.group_members.map((m) => ({ id: m.user_id, name: m.profiles?.name ?? "?" }));

  return (
    <div className="mx-auto max-w-2xl">
      <Link href={`/groups/${group.id}`} className="inline-flex items-center gap-1 text-sm text-muted hover:text-fg">
        <ArrowLeft className="size-4" /> {group.name}
      </Link>
      <h1 className="mt-4 mb-8 text-3xl font-bold tracking-tight">Add expense</h1>
      <ExpenseForm groupId={group.id} groupName={group.name} members={members} me={user.id} />
    </div>
  );
}

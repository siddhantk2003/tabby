import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { NewGroupForm } from "./new-group-form";

export default function NewGroupPage() {
  return (
    <div className="mx-auto max-w-md">
      <Link href="/groups" className="inline-flex items-center gap-1 text-sm text-muted hover:text-fg">
        <ArrowLeft className="size-4" /> Groups
      </Link>
      <h1 className="mt-4 text-3xl font-bold tracking-tight">New group</h1>
      <p className="mt-1 mb-8 text-muted">A trip, a flat, a coffee habit. You&apos;ll get an invite link next.</p>
      <NewGroupForm />
    </div>
  );
}

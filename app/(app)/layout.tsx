import Link from "next/link";
import { LogOut } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { Logo } from "@/components/logo";
import { AddExpenseFab, BottomNav, SidebarNav } from "@/components/nav";
import { OfflineSync } from "@/components/offline-sync";
import { requireProfile } from "@/lib/auth";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, profile } = await requireProfile();

  return (
    <div className="mx-auto flex min-h-dvh max-w-[1440px]">
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-line p-5 md:flex">
        <Logo className="mb-8" />
        <SidebarNav />
        <div className="mt-6 rounded-card bg-surface p-4">
          <p className="text-sm font-semibold">Good times.<br />Zero awkward math.</p>
          <p className="mt-2 text-xs text-muted">Less chasing, more living.</p>
        </div>
        <div className="mt-auto flex items-center gap-3">
          <Link href="/profile" className="flex min-w-0 flex-1 items-center gap-3 rounded-lg hover:opacity-80">
            <Avatar name={profile.name} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm">{profile.name}</p>
              <p className="text-xs text-muted">{profile.upi_id ? profile.upi_id : "Add your UPI ID"}</p>
            </div>
          </Link>
          <form action="/auth/signout" method="post">
            <button aria-label="Sign out" className="rounded-lg p-2 text-muted hover:bg-surface hover:text-fg">
              <LogOut className="size-4" />
            </button>
          </form>
        </div>
      </aside>
      <main className="min-w-0 flex-1 px-4 pt-6 pb-24 md:px-8 md:pb-10">
        {/* renderedAt: per-request render time, used to spot pages served from the phone's saved copies */}
        <OfflineSync userId={user.id} renderedAt={Date.now()} />
        {children}
      </main>
      <AddExpenseFab />
      <BottomNav />
    </div>
  );
}

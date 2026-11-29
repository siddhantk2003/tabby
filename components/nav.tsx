"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Activity, Home, Plus, Users, UsersRound } from "lucide-react";

export const NAV = [
  { href: "/", label: "Overview", icon: Home },
  { href: "/groups", label: "Your groups", icon: UsersRound },
  { href: "/activity", label: "Activity", icon: Activity },
  { href: "/friends", label: "Friends", icon: Users },
];

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

export function SidebarNav() {
  const pathname = usePathname();
  return (
    <nav className="space-y-1">
      {NAV.map(({ href, label, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition ${
            isActive(pathname, href) ? "bg-surface-2 text-fg" : "text-muted hover:text-fg"
          }`}
        >
          <Icon className="size-4" />
          {label}
        </Link>
      ))}
    </nav>
  );
}

export function BottomNav() {
  const pathname = usePathname();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-10 grid grid-cols-4 border-t border-line bg-bg/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
      {NAV.map(({ href, label, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          className={`flex flex-col items-center gap-1 py-2.5 text-[11px] ${
            isActive(pathname, href) ? "text-accent" : "text-muted"
          }`}
        >
          <Icon className="size-5" />
          {label === "Your groups" ? "Groups" : label}
        </Link>
      ))}
    </nav>
  );
}

/** Mobile floating "Add expense". Hidden on forms (expense, settle up) so it can't cover their buttons. */
export function AddExpenseFab() {
  const pathname = usePathname();
  if (pathname.includes("/expenses") || pathname.endsWith("/settle") || pathname.endsWith("/summary")) return null;
  const match = /^\/groups\/([0-9a-f-]{36})/i.exec(pathname);
  const href = match ? `/groups/${match[1]}/expenses/new` : "/expenses/new";
  return (
    <Link
      href={href}
      aria-label="Add expense"
      className="fixed right-4 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-10 grid size-14 place-items-center rounded-2xl bg-accent text-accent-fg shadow-lg shadow-black/40 md:hidden"
    >
      <Plus className="size-6" />
    </Link>
  );
}

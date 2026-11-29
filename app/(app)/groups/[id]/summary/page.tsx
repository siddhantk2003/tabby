import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Download } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { requireProfile } from "@/lib/auth";
import { CATEGORIES, categoryIcon } from "@/lib/categories";
import { listGroupExpenses } from "@/lib/data/expenses";
import { getGroup } from "@/lib/data/groups";
import { getNames } from "@/lib/data/profiles";
import { formatPaise, formatSigned } from "@/lib/money";
import { summarize } from "@/lib/summary";

const dayFmt = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short" });

export default async function SummaryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [{ user }, group, expenses] = await Promise.all([requireProfile(), getGroup(id), listGroupExpenses(id)]);
  if (!group) notFound();

  const s = summarize(expenses);
  const names = new Map([
    ...(await getNames(s.byPerson.map((p) => p.userId))),
    ...group.group_members.map((m) => [m.user_id, m.profiles?.name ?? "Someone"] as const),
  ]);
  const label = (cat: string) => CATEGORIES.find((c) => c.id === cat)?.label ?? "Other";
  const pct = (p: number) => (s.totalPaise ? Math.round((p / s.totalPaise) * 100) : 0);
  const maxCat = s.byCategory[0]?.paise ?? 0;

  return (
    <div className="mx-auto max-w-2xl">
      <Link href={`/groups/${group.id}`} className="inline-flex items-center gap-1 text-sm text-muted hover:text-fg">
        <ArrowLeft className="size-4" /> {group.name}
      </Link>
      <div className="mt-4 flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-3xl font-bold tracking-tight">Summary</h1>
        <a href={`/groups/${group.id}/export`} download className="flex items-center gap-1.5 text-sm text-muted hover:text-fg">
          <Download className="size-4" /> Export CSV
        </a>
      </div>

      {s.count === 0 ? (
        <p className="mt-8 rounded-card bg-surface p-8 text-center text-sm text-muted">No expenses yet.</p>
      ) : (
        <>
          {/* Headline numbers */}
          <section className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-card bg-highlight p-5 text-highlight-fg">
              <p className="text-sm">Total spent</p>
              <p className="mt-1 text-3xl font-bold tabular-nums">{formatPaise(s.totalPaise)}</p>
              <p className="mt-1 text-xs opacity-70">{s.count} {s.count === 1 ? "expense" : "expenses"}</p>
            </div>
            <div className="rounded-card bg-surface p-5">
              <p className="text-xs text-muted">Dates</p>
              <p className="mt-1 font-semibold">
                {s.firstDay === s.lastDay
                  ? dayFmt.format(new Date(s.firstDay!))
                  : `${dayFmt.format(new Date(s.firstDay!))} – ${dayFmt.format(new Date(s.lastDay!))}`}
              </p>
              <p className="mt-1 text-xs text-muted">{s.days} {s.days === 1 ? "day" : "days"}</p>
            </div>
            <div className="rounded-card bg-surface p-5">
              <p className="text-xs text-muted">Per day</p>
              <p className="mt-1 text-xl font-bold tabular-nums">{formatPaise(s.perDayPaise)}</p>
              <p className="mt-1 text-xs text-muted">whole group</p>
            </div>
          </section>

          {/* By category: one series, so one hue; values written out, no legend needed */}
          <section className="mt-8">
            <h2 className="text-lg font-bold tracking-tight">By category</h2>
            <ul className="mt-3 space-y-3 rounded-card bg-surface p-5">
              {s.byCategory.map((c) => {
                const Icon = categoryIcon(c.category);
                return (
                  <li key={c.category}>
                    <div className="flex items-center gap-2 text-sm">
                      <Icon className="size-4 text-muted" />
                      <span className="flex-1">{label(c.category)}</span>
                      <span className="tabular-nums">{formatPaise(c.paise)}</span>
                      <span className="w-10 text-right text-xs text-muted tabular-nums">{pct(c.paise)}%</span>
                    </div>
                    <div
                      className="mt-1.5 h-2 rounded-full bg-accent"
                      style={{ width: `${Math.max(2, (c.paise / maxCat) * 100)}%` }}
                      role="presentation"
                    />
                  </li>
                );
              })}
            </ul>
          </section>

          {/* Per person: a table, since the numbers are the point */}
          <section className="mt-8">
            <h2 className="text-lg font-bold tracking-tight">Who paid, who used</h2>
            <p className="mt-1 text-sm text-muted">
              <span className="text-fg">Paid</span> is money they put down. <span className="text-fg">Share</span> is what
              their part of the expenses came to. Payments between friends aren&apos;t counted here.
            </p>
            <div className="mt-3 overflow-x-auto rounded-card bg-surface">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-muted">
                    <th className="px-4 py-3 font-normal">Person</th>
                    <th className="px-2 py-3 text-right font-normal">Paid</th>
                    <th className="px-2 py-3 text-right font-normal">Share</th>
                    <th className="px-4 py-3 text-right font-normal">Difference</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {s.byPerson.map((p) => {
                    const diff = p.paidPaise - p.sharePaise;
                    const name = names.get(p.userId) ?? "Someone";
                    return (
                      <tr key={p.userId}>
                        <td className="px-4 py-3">
                          <span className="flex items-center gap-2">
                            <Avatar name={name} className="size-6 text-[10px]" />
                            <span className="truncate">{p.userId === user.id ? "You" : name}</span>
                          </span>
                        </td>
                        <td className="px-2 py-3 text-right tabular-nums">{formatPaise(p.paidPaise)}</td>
                        <td className="px-2 py-3 text-right tabular-nums">{formatPaise(p.sharePaise)}</td>
                        <td className={`px-4 py-3 text-right tabular-nums ${diff > 0 ? "text-positive" : diff < 0 ? "text-negative" : "text-muted"}`}>
                          {formatSigned(diff)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}

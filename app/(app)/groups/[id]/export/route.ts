import { NextResponse, type NextRequest } from "next/server";
import { buildGroupCsv } from "@/lib/csv";
import { getGroupBalances } from "@/lib/data/balances";
import { listGroupExpenses } from "@/lib/data/expenses";
import { getGroup } from "@/lib/data/groups";
import { getNames } from "@/lib/data/profiles";
import { listGroupSettlements } from "@/lib/data/settlements";

/** GET /groups/:id/export -> CSV download. RLS limits it to members of the group. */
export async function GET(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new NextResponse("Not found", { status: 404 });

  const [group, expenses, payments, balances] = await Promise.all([
    getGroup(id),
    listGroupExpenses(id),
    listGroupSettlements(id, 10_000),
    getGroupBalances(id),
  ]);
  if (!group) return new NextResponse("Not found", { status: 404 });

  // Current members plus anyone in the history who has since left.
  const current = group.group_members.map((m) => ({ id: m.user_id, name: m.profiles?.name ?? "Someone" }));
  const formerIds = [
    ...expenses.flatMap((e) => [e.paidBy, ...e.splits.map((s) => s.userId)]),
    ...payments.flatMap((p) => [p.fromUser, p.toUser]),
  ].filter((u) => !current.some((m) => m.id === u));
  const formerNames = await getNames(formerIds);
  const people = [...current, ...[...formerNames].map(([pid, name]) => ({ id: pid, name: `${name} (left)` }))];

  const csv = buildGroupCsv({ groupName: group.name, people, expenses, payments, balances });
  const slug = group.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "group";
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="splityy-${slug}-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}

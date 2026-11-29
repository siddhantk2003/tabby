import type { ExpenseRow } from "./expense-math";

export type GroupSummary = {
  totalPaise: number;
  count: number;
  firstDay: string | null;
  lastDay: string | null;
  days: number;
  perDayPaise: number; // rounded down; display only
  byCategory: { category: string; paise: number; count: number }[];
  /** paid = money they put down; share = what they used. */
  byPerson: { userId: string; paidPaise: number; sharePaise: number }[];
};

function daysBetween(a: string, b: string) {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000) + 1;
}

/** Everything in integer paise; categories and people sorted largest first. */
export function summarize(expenses: ExpenseRow[]): GroupSummary {
  const total = expenses.reduce((n, e) => n + e.amountPaise, 0);
  const dates = expenses.map((e) => e.spentAt).sort();
  const days = dates.length ? daysBetween(dates[0]!, dates[dates.length - 1]!) : 0;

  const cats = new Map<string, { paise: number; count: number }>();
  const people = new Map<string, { paidPaise: number; sharePaise: number }>();
  const person = (id: string) => people.get(id) ?? people.set(id, { paidPaise: 0, sharePaise: 0 }).get(id)!;

  for (const e of expenses) {
    const c = cats.get(e.category) ?? { paise: 0, count: 0 };
    cats.set(e.category, { paise: c.paise + e.amountPaise, count: c.count + 1 });
    person(e.paidBy).paidPaise += e.amountPaise;
    for (const s of e.splits) person(s.userId).sharePaise += s.sharePaise;
  }

  return {
    totalPaise: total,
    count: expenses.length,
    firstDay: dates[0] ?? null,
    lastDay: dates[dates.length - 1] ?? null,
    days,
    perDayPaise: days ? Math.floor(total / days) : 0,
    byCategory: [...cats].map(([category, v]) => ({ category, ...v })).sort((a, b) => b.paise - a.paise),
    byPerson: [...people]
      .map(([userId, v]) => ({ userId, ...v }))
      .sort((a, b) => b.sharePaise - a.sharePaise || b.paidPaise - a.paidPaise),
  };
}

import { describe, expect, it } from "vitest";
import type { ExpenseRow } from "./expense-math";
import { summarize } from "./summary";

const e = (amount: number, category: string, paidBy: string, day: string, splits: [string, number][]): ExpenseRow => ({
  id: `${category}${day}`, title: category, amountPaise: amount, paidBy, paidByName: paidBy, category, spentAt: day,
  splitType: "exact", note: null, receiptPath: null,
  splits: splits.map(([userId, sharePaise]) => ({ userId, sharePaise, weight: null })), paidUserIds: [], sharePayments: {},
});

describe("summarize", () => {
  const s = summarize([
    e(30000, "food", "k", "2026-11-28", [["k", 10000], ["r", 10000], ["n", 10000]]),
    e(50000, "stay", "r", "2026-11-27", [["k", 25000], ["r", 25000]]),
    e(10001, "food", "k", "2026-11-29", [["k", 5001], ["n", 5000]]),
  ]);

  it("totals and date range", () => {
    expect(s.totalPaise).toBe(90001);
    expect([s.firstDay, s.lastDay, s.days]).toEqual(["2026-11-27", "2026-11-29", 3]);
    expect(s.perDayPaise).toBe(30000); // floor(90001 / 3)
  });
  it("groups by category, largest first", () => {
    expect(s.byCategory).toEqual([
      { category: "stay", paise: 50000, count: 1 },
      { category: "food", paise: 40001, count: 2 },
    ]);
  });
  it("paid vs share per person; shares add up to the total", () => {
    const k = s.byPerson.find((p) => p.userId === "k")!;
    expect(k).toEqual({ userId: "k", paidPaise: 40001, sharePaise: 40001 });
    expect(s.byPerson.reduce((n, p) => n + p.sharePaise, 0)).toBe(s.totalPaise);
    expect(s.byPerson.reduce((n, p) => n + p.paidPaise, 0)).toBe(s.totalPaise);
  });
  it("handles an empty group", () => {
    expect(summarize([])).toMatchObject({ totalPaise: 0, count: 0, days: 0, perDayPaise: 0, byCategory: [], byPerson: [] });
  });
});

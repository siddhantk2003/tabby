import { describe, expect, it } from "vitest";
import type { ExpenseRow } from "./expense-math";
import { filterExpenses, NO_FILTER } from "./expense-filter";

const e = (id: string, title: string, category: string, paidBy: string, inSplit: string[], note: string | null = null): ExpenseRow => ({
  id, title, amountPaise: 100, paidBy, paidByName: paidBy, category, spentAt: "2026-11-29", splitType: "equal",
  note, receiptPath: null, splits: inSplit.map((u) => ({ userId: u, sharePaise: 50, weight: null })),
  paidUserIds: [], sharePayments: {},
});
const list = [
  e("1", "Dinner at Britto's", "food", "k", ["r", "n"]),
  e("2", "Cab to Baga", "travel", "a", ["a", "n"], "airport café run"),
  e("3", "Stay in Anjuna", "stay", "r", ["r", "a"]),
];
const ids = (r: ExpenseRow[]) => r.map((x) => x.id);

describe("filterExpenses", () => {
  it("returns everything with no filter", () => expect(ids(filterExpenses(list, NO_FILTER))).toEqual(["1", "2", "3"]));
  it("searches title and note, all words, case/accent-insensitive", () => {
    expect(ids(filterExpenses(list, { ...NO_FILTER, text: "britto DINNER" }))).toEqual(["1"]);
    expect(ids(filterExpenses(list, { ...NO_FILTER, text: "cafe" }))).toEqual(["2"]);
  });
  it("filters by category", () => expect(ids(filterExpenses(list, { ...NO_FILTER, category: "stay" }))).toEqual(["3"]));
  it("filters by person who paid or is in the split", () => {
    expect(ids(filterExpenses(list, { ...NO_FILTER, personId: "n" }))).toEqual(["1", "2"]);
    expect(ids(filterExpenses(list, { ...NO_FILTER, personId: "k" }))).toEqual(["1"]);
  });
  it("combines filters", () => expect(ids(filterExpenses(list, { text: "a", personId: "a", category: "travel" }))).toEqual(["2"]));
});

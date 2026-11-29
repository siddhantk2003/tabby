import { describe, expect, it } from "vitest";
import { myDelta, shareProgress, type ExpenseRow } from "./expense-math";

const e = (paidUserIds: string[]): ExpenseRow => ({
  id: "e", title: "Dinner", amountPaise: 900, paidBy: "p", paidByName: "P", category: "food",
  spentAt: "2026-11-29", splitType: "equal", note: null, receiptPath: null,
  splits: [
    { userId: "p", sharePaise: 300, weight: null },
    { userId: "a", sharePaise: 300, weight: null },
    { userId: "b", sharePaise: 300, weight: null },
  ],
  paidUserIds,
  sharePayments: {},
});

describe("myDelta with shares paid back", () => {
  it("payer is owed only unpaid shares", () => {
    expect(myDelta(e([]), "p")).toBe(600);
    expect(myDelta(e(["a"]), "p")).toBe(300);
    expect(myDelta(e(["a", "b"]), "p")).toBe(0);
  });
  it("a member owes their share until it's paid", () => {
    expect(myDelta(e([]), "a")).toBe(-300);
    expect(myDelta(e(["a"]), "a")).toBe(0);
  });
  it("someone not in the split is unaffected", () => {
    expect(myDelta(e([]), "z")).toBe(0);
  });
});

describe("shareProgress", () => {
  it("counts shares owed to the payer", () => {
    expect(shareProgress(e(["b"]))).toEqual({ total: 2, paid: 1 });
  });
});

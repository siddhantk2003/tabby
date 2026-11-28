import { describe, expect, it } from "vitest";
import { computeSplit, SplitError, type SplitInput } from "./split";

const people = (...ids: string[]): SplitInput[] => ids.map((userId) => ({ userId, value: 0 }));
const sum = (r: { sharePaise: number }[]) => r.reduce((s, x) => s + x.sharePaise, 0);
const shares = (r: { userId: string; sharePaise: number }[]) =>
  Object.fromEntries(r.map((x) => [x.userId, x.sharePaise]));

describe("equal", () => {
  it("splits evenly", () => {
    expect(shares(computeSplit(30000, "equal", people("a", "b", "c")))).toEqual({ a: 10000, b: 10000, c: 10000 });
  });
  it("gives leftover paise deterministically", () => {
    // ₹100 / 3 = 3333.33… paise each -> one person gets the extra paisa
    const r = computeSplit(10000, "equal", people("c", "a", "b"));
    expect(shares(r)).toEqual({ a: 3334, b: 3333, c: 3333 });
    expect(sum(r)).toBe(10000);
  });
  it("is the same regardless of input order", () => {
    expect(computeSplit(10001, "equal", people("b", "c", "a"))).toEqual(
      computeSplit(10001, "equal", people("a", "b", "c")),
    );
  });
  it("handles 1 paisa among many", () => {
    const r = computeSplit(1, "equal", people("a", "b", "c"));
    expect(sum(r)).toBe(1);
  });
});

describe("exact", () => {
  it("accepts amounts that add up", () => {
    const r = computeSplit(50000, "exact", [
      { userId: "a", value: 30000 },
      { userId: "b", value: 20000 },
    ]);
    expect(shares(r)).toEqual({ a: 30000, b: 20000 });
  });
  it("rejects amounts that don't", () => {
    expect(() => computeSplit(50000, "exact", [{ userId: "a", value: 100 }])).toThrow(SplitError);
  });
});

describe("percent (basis points)", () => {
  it("splits 50/30/20", () => {
    const r = computeSplit(100000, "percent", [
      { userId: "a", value: 5000 },
      { userId: "b", value: 3000 },
      { userId: "c", value: 2000 },
    ]);
    expect(shares(r)).toEqual({ a: 50000, b: 30000, c: 20000 });
  });
  it("handles 33.33/33.33/33.34", () => {
    const r = computeSplit(99999, "percent", [
      { userId: "a", value: 3333 },
      { userId: "b", value: 3333 },
      { userId: "c", value: 3334 },
    ]);
    expect(sum(r)).toBe(99999);
  });
  it("requires 100%", () => {
    expect(() => computeSplit(1000, "percent", [{ userId: "a", value: 9999 }])).toThrow(/100%/);
  });
});

describe("shares", () => {
  it("weights by shares (couple counts as 2)", () => {
    const r = computeSplit(90000, "shares", [
      { userId: "a", value: 2 },
      { userId: "b", value: 1 },
    ]);
    expect(shares(r)).toEqual({ a: 60000, b: 30000 });
  });
  it("zero-share people get nothing, even from leftovers", () => {
    const r = computeSplit(10, "shares", [
      { userId: "a", value: 0 },
      { userId: "b", value: 1 },
      { userId: "c", value: 2 },
    ]);
    expect(shares(r).a).toBe(0);
    expect(sum(r)).toBe(10);
  });
});

describe("guards", () => {
  it("rejects empty, duplicate, and non-positive totals", () => {
    expect(() => computeSplit(100, "equal", [])).toThrow(SplitError);
    expect(() => computeSplit(100, "equal", people("a", "a"))).toThrow(SplitError);
    expect(() => computeSplit(0, "equal", people("a"))).toThrow(SplitError);
  });
  it("always sums exactly (randomized)", () => {
    for (let n = 0; n < 500; n++) {
      const total = 1 + Math.floor(Math.random() * 10_000_000);
      const k = 1 + Math.floor(Math.random() * 12);
      const ins = Array.from({ length: k }, (_, i) => ({
        userId: `u${i}`,
        value: 1 + Math.floor(Math.random() * 5),
      }));
      expect(sum(computeSplit(total, "shares", ins))).toBe(total);
      expect(sum(computeSplit(total, "equal", ins))).toBe(total);
    }
  });
});

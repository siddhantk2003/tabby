import { describe, expect, it } from "vitest";
import { friendBalances, suggestTransfers, upiLink, type Net } from "./settle";

const apply = (nets: Net[], ts: ReturnType<typeof suggestTransfers>) => {
  const m = new Map(nets.map((n) => [n.userId, n.netPaise]));
  for (const t of ts) {
    m.set(t.from, m.get(t.from)! + t.amountPaise);
    m.set(t.to, m.get(t.to)! - t.amountPaise);
  }
  return [...m.values()];
};

describe("suggestTransfers", () => {
  it("settles the Goa trip example", () => {
    const nets = [
      { userId: "riya", netPaise: 248328 },
      { userId: "kabir", netPaise: 175050 },
      { userId: "arjun", netPaise: -171673 },
      { userId: "neha", netPaise: -251705 },
    ];
    const ts = suggestTransfers(nets);
    expect(ts.length).toBeLessThanOrEqual(3);
    expect(apply(nets, ts).every((v) => v === 0)).toBe(true);
    expect(ts[0]).toEqual({ from: "neha", to: "riya", amountPaise: 248328 });
  });

  it("returns nothing when everyone is settled", () => {
    expect(suggestTransfers([{ userId: "a", netPaise: 0 }, { userId: "b", netPaise: 0 }])).toEqual([]);
  });

  it("rejects balances that don't sum to zero", () => {
    expect(() => suggestTransfers([{ userId: "a", netPaise: 1 }])).toThrow();
  });

  it("always fully settles in at most n-1 transfers (randomized)", () => {
    for (let r = 0; r < 300; r++) {
      const n = 2 + Math.floor(Math.random() * 10);
      const nets: Net[] = Array.from({ length: n - 1 }, (_, i) => ({
        userId: `u${i}`,
        netPaise: Math.floor(Math.random() * 200000) - 100000,
      }));
      nets.push({ userId: "last", netPaise: -nets.reduce((s, x) => s + x.netPaise, 0) });
      const ts = suggestTransfers(nets);
      expect(ts.length).toBeLessThanOrEqual(n - 1);
      expect(ts.every((t) => t.amountPaise > 0)).toBe(true);
      expect(apply(nets, ts).every((v) => v === 0)).toBe(true);
    }
  });
});

describe("upiLink", () => {
  it("builds a UPI deep link with exact rupees", () => {
    expect(upiLink({ upiId: "riya@okaxis", name: "Riya S", amountPaise: 248328, note: "tabby: Goa trip" })).toBe(
      "upi://pay?pa=riya%40okaxis&pn=Riya%20S&am=2483.28&cu=INR&tn=tabby%3A%20Goa%20trip",
    );
    expect(upiLink({ upiId: "a@b", name: "A", amountPaise: 5, note: "" })).toContain("am=0.05");
  });
});


describe("friendBalances", () => {
  it("aggregates my transfers per friend across groups", () => {
    const r = friendBalances(
      [
        { groupId: "goa", nets: [{ userId: "me", netPaise: -500 }, { userId: "riya", netPaise: 500 }] },
        { groupId: "cafe", nets: [{ userId: "me", netPaise: 200 }, { userId: "riya", netPaise: -200 }] },
        { groupId: "flat", nets: [{ userId: "x", netPaise: 100 }, { userId: "y", netPaise: -100 }] },
      ],
      "me",
    );
    expect(r).toEqual([
      { friendId: "riya", netPaise: -300, byGroup: [{ groupId: "goa", netPaise: -500 }, { groupId: "cafe", netPaise: 200 }] },
    ]);
  });
});

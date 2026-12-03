import { describe, expect, it } from "vitest";
import { capToOwed, debtsByPair, friendBalances, suggestTransfers, unpaidShares, upiLink, type Net } from "./settle";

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
    expect(upiLink({ upiId: "riya@okaxis", name: "Riya S", amountPaise: 248328, note: "splityy: Goa trip" })).toBe(
      "upi://pay?pa=riya%40okaxis&pn=Riya%20S&am=2483.28&cu=INR&tn=splityy%3A%20Goa%20trip",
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

describe("unpaidShares / debtsByPair", () => {
  const expenses = [
    { id: "e1", title: "Dinner", spentAt: "2026-11-28", paidBy: "k",
      splits: [{ userId: "r", sharePaise: 100 }, { userId: "a", sharePaise: 100 }, { userId: "n", sharePaise: 100 }],
      paidUserIds: ["r"] },
    { id: "e2", title: "Cab", spentAt: "2026-11-27", paidBy: "a",
      splits: [{ userId: "a", sharePaise: 50 }, { userId: "n", sharePaise: 50 }, { userId: "k", sharePaise: 0 }],
      paidUserIds: [] },
  ];

  it("lists only shares still owed, oldest first, skipping the payer, zero shares and paid ones", () => {
    expect(unpaidShares(expenses).map((d) => `${d.title}:${d.from}->${d.to}`)).toEqual([
      "Cab:n->a", "Dinner:a->k", "Dinner:n->k",
    ]);
  });

  it("groups per person pair with totals", () => {
    const pairs = debtsByPair(unpaidShares(expenses));
    expect(pairs.map((p) => `${p.from}->${p.to}:${p.totalPaise}:${p.items.length}`)).toEqual([
      "a->k:100:1", "n->k:100:1", "n->a:50:1",
    ]);
  });
});

describe("capToOwed", () => {
  const d = (title: string, spentAt: string, amountPaise: number) =>
    ({ expenseId: title, title, spentAt, from: "me", to: "x", amountPaise });
  const debts = [d("c", "2026-11-03", 300), d("a", "2026-11-01", 100), d("b", "2026-11-02", 200)];

  it("shows everything when I owe it all", () => {
    const r = capToOwed(debts, 600);
    expect(r.payable.map((x) => x.title)).toEqual(["a", "b", "c"]);
    expect(r.covered).toEqual([]);
  });
  it("caps oldest-first at my real debt", () => {
    const r = capToOwed(debts, 350);
    expect(r.payable.map((x) => x.title)).toEqual(["a", "b"]);
    expect(r.covered.map((x) => x.title)).toEqual(["c"]);
    expect(r.leftoverPaise).toBe(50);
  });
  it("covers everything when I owe nothing overall", () => {
    const r = capToOwed(debts, 0);
    expect(r.payable).toEqual([]);
    expect(r.covered).toHaveLength(3);
    expect(r.leftoverPaise).toBe(0);
  });
  it("treats negative (I'm owed) as zero", () => {
    expect(capToOwed(debts, -500).payable).toEqual([]);
  });
});

import { assertPaise } from "./money";

export type Net = { userId: string; netPaise: number };
export type Transfer = { from: string; to: string; amountPaise: number };

/**
 * Fewest-ish transfers to settle a group: repeatedly match the person who owes the most
 * with the person owed the most. Produces at most n−1 transfers. Ties are broken by userId
 * so every device suggests the same plan.
 *
 * `nets` must sum to zero (positive = owed money, negative = owes money).
 */
export function suggestTransfers(nets: Net[]): Transfer[] {
  nets.forEach((n) => assertPaise(n.netPaise));
  const total = nets.reduce((s, n) => s + n.netPaise, 0);
  if (total !== 0) throw new Error(`Balances must sum to zero, got ${total}`);

  const byAmount = (a: Net, b: Net) => b.netPaise - a.netPaise || a.userId.localeCompare(b.userId);
  const creditors = nets.filter((n) => n.netPaise > 0).map((n) => ({ ...n })).sort(byAmount);
  const debtors = nets
    .filter((n) => n.netPaise < 0)
    .map((n) => ({ userId: n.userId, netPaise: -n.netPaise }))
    .sort(byAmount);

  const out: Transfer[] = [];
  while (creditors.length && debtors.length) {
    const c = creditors[0]!;
    const d = debtors[0]!;
    const amount = Math.min(c.netPaise, d.netPaise);
    out.push({ from: d.userId, to: c.userId, amountPaise: amount });
    c.netPaise -= amount;
    d.netPaise -= amount;
    if (c.netPaise === 0) creditors.shift();
    if (d.netPaise === 0) debtors.shift();
    creditors.sort(byAmount);
    debtors.sort(byAmount);
  }
  return out;
}

/** UPI deep link that opens GPay/PhonePe/Paytm with the payee and amount filled in. */
export function upiLink(opts: { upiId: string; name: string; amountPaise: number; note: string }): string {
  assertPaise(opts.amountPaise);
  const rupees = `${Math.trunc(opts.amountPaise / 100)}.${String(opts.amountPaise % 100).padStart(2, "0")}`;
  const params = new URLSearchParams({
    pa: opts.upiId,
    pn: opts.name,
    am: rupees,
    cu: "INR",
    tn: opts.note.slice(0, 50),
  });
  return `upi://pay?${params.toString().replace(/\+/g, "%20")}`;
}

export type FriendBalance = {
  friendId: string;
  /** + they owe me, – I owe them (sum across groups). */
  netPaise: number;
  byGroup: { groupId: string; netPaise: number }[];
};

/**
 * What I owe / am owed per friend, using the same suggested transfers as each group's
 * Settle up page, so the two screens always agree.
 */
export function friendBalances(groups: { groupId: string; nets: Net[] }[], me: string): FriendBalance[] {
  const byFriend = new Map<string, FriendBalance>();
  for (const { groupId, nets } of groups) {
    for (const t of suggestTransfers(nets)) {
      if (t.from !== me && t.to !== me) continue;
      const friend = t.from === me ? t.to : t.from;
      const amount = t.from === me ? -t.amountPaise : t.amountPaise;
      const fb = byFriend.get(friend) ?? { friendId: friend, netPaise: 0, byGroup: [] };
      fb.netPaise += amount;
      fb.byGroup.push({ groupId, netPaise: amount });
      byFriend.set(friend, fb);
    }
  }
  return [...byFriend.values()].sort((a, b) => Math.abs(b.netPaise) - Math.abs(a.netPaise));
}

/** One unpaid share of one expense: `from` owes `to` (the payer) this much for it. */
export type ShareDebt = {
  expenseId: string;
  title: string;
  spentAt: string;
  from: string;
  to: string;
  amountPaise: number;
};

type ExpenseLike = {
  id: string;
  title: string;
  spentAt: string;
  paidBy: string;
  splits: { userId: string; sharePaise: number }[];
  paidUserIds: string[];
};

/** Every share still owed to its expense's payer (not marked paid back), oldest first. */
export function unpaidShares(expenses: ExpenseLike[]): ShareDebt[] {
  const out: ShareDebt[] = [];
  for (const e of expenses) {
    for (const s of e.splits) {
      if (s.userId === e.paidBy || s.sharePaise === 0 || e.paidUserIds.includes(s.userId)) continue;
      out.push({ expenseId: e.id, title: e.title, spentAt: e.spentAt, from: s.userId, to: e.paidBy, amountPaise: s.sharePaise });
    }
  }
  return out.sort((a, b) => a.spentAt.localeCompare(b.spentAt) || a.title.localeCompare(b.title));
}

/** Group share debts by (from, to): what one person owes another, expense by expense. */
export function debtsByPair(debts: ShareDebt[]) {
  const pairs = new Map<string, { from: string; to: string; totalPaise: number; items: ShareDebt[] }>();
  for (const d of debts) {
    const key = `${d.from}→${d.to}`;
    const p = pairs.get(key) ?? { from: d.from, to: d.to, totalPaise: 0, items: [] };
    p.totalPaise += d.amountPaise;
    p.items.push(d);
    pairs.set(key, p);
  }
  return [...pairs.values()].sort((a, b) => b.totalPaise - a.totalPaise);
}

/**
 * Of the shares I still owe (expense by expense), which ones should I actually pay?
 * Lump payments and what others owe me can cover some of them, so only pay up to my
 * real overall debt (`owedPaise`), oldest first. The rest are "covered" (no pay buttons).
 * `leftoverPaise` is debt that doesn't fit a whole share (pay it via Smart settle).
 */
export function capToOwed(myDebts: ShareDebt[], owedPaise: number) {
  const ordered = [...myDebts].sort((a, b) => a.spentAt.localeCompare(b.spentAt) || a.title.localeCompare(b.title));
  const payable: ShareDebt[] = [];
  const covered: ShareDebt[] = [];
  let remaining = Math.max(0, owedPaise);
  let stopped = false;
  for (const d of ordered) {
    if (!stopped && d.amountPaise <= remaining) {
      payable.push(d);
      remaining -= d.amountPaise;
    } else {
      stopped = true; // oldest first: once one doesn't fit, everything after is covered
      covered.push(d);
    }
  }
  return { payable, covered, leftoverPaise: covered.length ? remaining : 0 };
}

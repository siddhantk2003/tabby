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

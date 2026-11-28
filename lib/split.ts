import { assertPaise } from "./money";

export type SplitType = "equal" | "exact" | "percent" | "shares";

/**
 * One participant's input. Meaning of `value` depends on the split type:
 * - equal:   ignored (included members split evenly)
 * - exact:   paise
 * - percent: percentage in basis points (1% = 100) so 33.33% stays an integer
 * - shares:  whole number of shares (e.g. 2 for a couple)
 */
export type SplitInput = { userId: string; value: number };
export type SplitResult = { userId: string; sharePaise: number };

export class SplitError extends Error {}

/**
 * Turn an expense total + inputs into exact paise per person.
 * Guarantees: integers only, every share >= 0, shares sum to exactly `totalPaise`.
 * Rounding leftovers go one paisa at a time to participants in `userId` order,
 * so the result is the same on every device.
 */
export function computeSplit(
  totalPaise: number,
  type: SplitType,
  inputs: SplitInput[],
): SplitResult[] {
  assertPaise(totalPaise);
  if (totalPaise <= 0) throw new SplitError("Amount must be more than ₹0.");
  if (new Set(inputs.map((i) => i.userId)).size !== inputs.length) {
    throw new SplitError("Someone is listed twice.");
  }
  const people = [...inputs].sort((a, b) => a.userId.localeCompare(b.userId));
  if (people.length === 0) throw new SplitError("Pick at least one person.");

  switch (type) {
    case "equal":
      return byWeights(totalPaise, people.map((p) => ({ userId: p.userId, value: 1 })));

    case "exact": {
      people.forEach((p) => {
        assertPaise(p.value);
        if (p.value < 0) throw new SplitError("Amounts can't be negative.");
      });
      const sum = people.reduce((s, p) => s + p.value, 0);
      if (sum !== totalPaise) {
        throw new SplitError(
          sum < totalPaise ? "The amounts add up to less than the total." : "The amounts add up to more than the total.",
        );
      }
      return people.map((p) => ({ userId: p.userId, sharePaise: p.value }));
    }

    case "percent": {
      const sum = people.reduce((s, p) => s + p.value, 0);
      people.forEach((p) => {
        if (!Number.isInteger(p.value) || p.value < 0) throw new SplitError("Use percentages like 25 or 33.33.");
      });
      if (sum !== 10_000) throw new SplitError("Percentages must add up to 100%.");
      return byWeights(totalPaise, people);
    }

    case "shares":
      people.forEach((p) => {
        if (!Number.isInteger(p.value) || p.value < 0) throw new SplitError("Shares must be whole numbers.");
      });
      if (people.every((p) => p.value === 0)) throw new SplitError("Give at least one person a share.");
      return byWeights(totalPaise, people);
  }
}

/** Largest-remainder method on integer weights; ties broken by userId order (already sorted). */
function byWeights(total: number, people: SplitInput[]): SplitResult[] {
  const weightSum = people.reduce((s, p) => s + p.value, 0);
  const rows = people.map((p) => {
    // Integer math: floor(total * w / W) and its remainder, without floats.
    const num = total * p.value;
    return { userId: p.userId, share: Math.floor(num / weightSum), rem: num % weightSum };
  });
  let leftover = total - rows.reduce((s, r) => s + r.share, 0);
  const order = rows
    .map((r, i) => ({ i, rem: r.rem }))
    .filter((r) => people[r.i]!.value > 0)
    .sort((a, b) => b.rem - a.rem || a.i - b.i);
  for (const { i } of order) {
    if (leftover === 0) break;
    rows[i]!.share += 1;
    leftover -= 1;
  }
  return rows.map((r) => ({ userId: r.userId, sharePaise: r.share }));
}

/**
 * Money helpers. All amounts are integer paise (₹1 = 100 paise).
 * Rupees appear only at the UI edge: parsing user input and formatting for display.
 */

const formatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

/** 125050 -> "₹1,250.50"; 120000 -> "₹1,200" */
export function formatPaise(paise: number): string {
  assertPaise(paise);
  const rupees = Math.trunc(paise / 100);
  const rest = Math.abs(paise % 100);
  // Format the rupee part as an integer, then append paise as text (no float division).
  const base = formatter.format(rupees === 0 && paise < 0 ? -0 : rupees);
  const sign = paise < 0 && rupees === 0 ? "-" : "";
  return rest === 0 ? `${sign}${base}` : `${sign}${base}.${String(rest).padStart(2, "0")}`;
}

/** Signed display used across the app: +₹800 / –₹250 / ₹0 */
export function formatSigned(paise: number): string {
  if (paise === 0) return formatPaise(0);
  return `${paise > 0 ? "+" : "–"}${formatPaise(Math.abs(paise))}`;
}

/**
 * Parse what a user typed ("1,250.5", "₹ 99", "12.05") into paise.
 * Returns null for anything that isn't a positive amount with at most 2 decimals.
 */
export function parseRupees(input: string, { allowZero = false } = {}): number | null {
  const n = parseFixed2(input.replace(/[₹,\s]/g, ""), 9);
  if (n === null) return null;
  return n > 0 || (allowZero && n === 0) ? n : null;
}

/** "33.33" -> 3333 basis points; accepts 0–100 with up to 2 decimals. */
export function parsePercent(input: string): number | null {
  const n = parseFixed2(input.replace(/[%\s]/g, ""), 3);
  return n !== null && n <= 10_000 ? n : null;
}

/** Basis points -> "33.33" / "50" */
export function bpToInput(bp: number): string {
  return paiseToInput(bp);
}

/** Parse a non-negative decimal with ≤2 places into an integer ×100, without floats. */
function parseFixed2(s: string, maxIntDigits: number): number | null {
  const m = new RegExp(`^(\\d{1,${maxIntDigits}})(?:\\.(\\d{0,2}))?$`).exec(s);
  if (!m) return null;
  return Number(m[1]) * 100 + Number((m[2] ?? "").padEnd(2, "0"));
}

/** Paise -> plain editable string for inputs: 125050 -> "1250.50", 120000 -> "1200" */
export function paiseToInput(paise: number): string {
  assertPaise(paise);
  const r = Math.trunc(paise / 100);
  const p = paise % 100;
  return p === 0 ? String(r) : `${r}.${String(p).padStart(2, "0")}`;
}

export function assertPaise(n: number): void {
  if (!Number.isSafeInteger(n)) throw new Error(`Expected integer paise, got ${n}`);
}

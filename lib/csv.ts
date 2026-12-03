import type { ExpenseRow } from "./expense-math";
import { assertPaise } from "./money";

/** Paise -> "1250.50" / "-12.05": a plain number spreadsheets can add up (no ₹ or commas). */
export function paiseToCsv(paise: number): string {
  assertPaise(paise);
  const sign = paise < 0 ? "-" : "";
  const abs = Math.abs(paise);
  return `${sign}${Math.trunc(abs / 100)}.${String(abs % 100).padStart(2, "0")}`;
}

/** RFC 4180 field; also defuses formula injection (=, +, -, @ at the start of text). */
export function csvField(v: string | number): string {
  let s = String(v);
  const isNumber = /^-?\d+(\.\d+)?$/.test(s); // amounts like "-600.25" must stay numbers
  if (typeof v === "string" && !isNumber && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

const row = (cells: (string | number)[]) => cells.map(csvField).join(",");

export function buildGroupCsv(input: {
  groupName: string;
  people: { id: string; name: string }[];
  expenses: ExpenseRow[];
  payments: { createdAt: string; fromUser: string; toUser: string; amountPaise: number; confirmed: boolean }[];
  balances: { userId: string; netPaise: number }[];
}): string {
  const name = new Map(input.people.map((p) => [p.id, p.name]));
  const who = (id: string) => name.get(id) ?? "Someone";
  const lines: string[] = [];

  lines.push(row([`splityy export: ${input.groupName}`]));
  lines.push("");
  lines.push(row(["Expenses"]));
  lines.push(row(["Date", "Description", "Category", "Paid by", "Amount (INR)", "Split", ...input.people.map((p) => `${p.name}'s share`), "Note"]));
  for (const e of [...input.expenses].sort((a, b) => a.spentAt.localeCompare(b.spentAt))) {
    const share = new Map(e.splits.map((s) => [s.userId, s.sharePaise]));
    lines.push(row([
      e.spentAt, e.title, e.category, who(e.paidBy), paiseToCsv(e.amountPaise), e.splitType,
      ...input.people.map((p) => paiseToCsv(share.get(p.id) ?? 0)),
      e.note ?? "",
    ]));
  }
  const total = input.expenses.reduce((n, e) => n + e.amountPaise, 0);
  lines.push(row(["", "Total", "", "", paiseToCsv(total)]));

  lines.push("");
  lines.push(row(["Payments"]));
  lines.push(row(["Date", "From", "To", "Amount (INR)", "Status"]));
  for (const p of [...input.payments].sort((a, b) => a.createdAt.localeCompare(b.createdAt))) {
    lines.push(row([p.createdAt.slice(0, 10), who(p.fromUser), who(p.toUser), paiseToCsv(p.amountPaise), p.confirmed ? "confirmed" : "awaiting confirmation"]));
  }

  lines.push("");
  lines.push(row(["Balances (+ gets back, - owes)"]));
  lines.push(row(["Person", "Net (INR)"]));
  for (const b of input.balances) lines.push(row([who(b.userId), paiseToCsv(b.netPaise)]));

  // BOM so Excel reads it as UTF-8 (names, ₹ in notes); CRLF line endings per RFC 4180.
  return "﻿" + lines.join("\r\n") + "\r\n";
}

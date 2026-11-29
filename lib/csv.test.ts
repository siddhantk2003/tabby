import { describe, expect, it } from "vitest";
import { buildGroupCsv, csvField, paiseToCsv } from "./csv";

describe("paiseToCsv", () => {
  it("formats exact rupees without floats", () => {
    expect(paiseToCsv(125050)).toBe("1250.50");
    expect(paiseToCsv(5)).toBe("0.05");
    expect(paiseToCsv(-1205)).toBe("-12.05");
    expect(paiseToCsv(0)).toBe("0.00");
  });
});

describe("csvField", () => {
  it("quotes commas, quotes and newlines", () => {
    expect(csvField('Dinner, "fancy"')).toBe('"Dinner, ""fancy"""');
    expect(csvField("a\nb")).toBe('"a\nb"');
  });
  it("defuses spreadsheet formulas in text", () => {
    expect(csvField("=HYPERLINK(1)")).toBe("'=HYPERLINK(1)");
    expect(csvField("-cab")).toBe("'-cab");
    expect(csvField(-5)).toBe("-5"); // numbers are fine
    expect(csvField("-600.25")).toBe("-600.25"); // ...including negative amounts as text
  });
});

describe("buildGroupCsv", () => {
  const csv = buildGroupCsv({
    groupName: "Goa",
    people: [{ id: "r", name: "Riya" }, { id: "k", name: "Kabir" }],
    expenses: [{
      id: "e", title: "Dinner, Britto's", amountPaise: 320050, paidBy: "k", paidByName: "Kabir", category: "food",
      spentAt: "2026-11-28", splitType: "equal", note: null, receiptPath: null,
      splits: [{ userId: "r", sharePaise: 160025, weight: null }, { userId: "k", sharePaise: 160025, weight: null }],
      paidUserIds: [], sharePayments: {},
    }],
    payments: [{ createdAt: "2026-11-29T10:00:00Z", fromUser: "r", toUser: "k", amountPaise: 100000, confirmed: true }],
    balances: [{ userId: "k", netPaise: 60025 }, { userId: "r", netPaise: -60025 }],
  });
  const lines = csv.split("\r\n");

  it("starts with a BOM and has one share column per person", () => {
    expect(csv.startsWith("﻿")).toBe(true);
    expect(lines).toContain("Date,Description,Category,Paid by,Amount (INR),Split,Riya's share,Kabir's share,Note");
    expect(lines).toContain('2026-11-28,"Dinner, Britto\'s",food,Kabir,3200.50,equal,1600.25,1600.25,');
  });
  it("includes payments and balances", () => {
    expect(lines).toContain("2026-11-29,Riya,Kabir,1000.00,confirmed");
    expect(lines).toContain("Riya,-600.25");
  });
});

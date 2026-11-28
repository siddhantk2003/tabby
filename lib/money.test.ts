import { describe, expect, it } from "vitest";
import { formatPaise, formatSigned, paiseToInput, parsePercent, parseRupees } from "./money";

describe("parseRupees", () => {
  it.each([
    ["1250", 125000],
    ["1,250.5", 125050],
    ["₹ 99", 9900],
    ["0.01", 1],
    ["12.", 1200],
    ["100000", 10000000],
  ])("%s -> %d paise", (input, paise) => expect(parseRupees(input)).toBe(paise));

  it.each(["", "0", "0.00", "-5", "1.234", "abc", "1e3", "12.3.4"])("rejects %j", (input) =>
    expect(parseRupees(input)).toBeNull(),
  );

  it("never produces float artifacts", () => {
    // 0.1 + 0.2 style bugs: 19.99 must be exactly 1999.
    expect(parseRupees("19.99")).toBe(1999);
    expect(parseRupees("4.35")).toBe(435);
  });
});

describe("formatting", () => {
  it("uses Indian digit grouping", () => {
    expect(formatPaise(12345678900)).toBe("₹12,34,56,789");
    expect(formatPaise(125050)).toBe("₹1,250.50");
    expect(formatPaise(5)).toBe("₹0.05");
  });
  it("signs amounts", () => {
    expect(formatSigned(80000)).toBe("+₹800");
    expect(formatSigned(-25000)).toBe("–₹250");
    expect(formatSigned(0)).toBe("₹0");
  });
  it("round-trips input strings", () => {
    expect(paiseToInput(125050)).toBe("1250.50");
    expect(paiseToInput(120000)).toBe("1200");
    expect(parseRupees(paiseToInput(1999))).toBe(1999);
  });
  it("rejects non-integer paise", () => {
    expect(() => formatPaise(1.5)).toThrow();
  });
});

describe("parsePercent / allowZero", () => {
  it("parses basis points", () => {
    expect(parsePercent("33.33")).toBe(3333);
    expect(parsePercent("100")).toBe(10000);
    expect(parsePercent("0")).toBe(0);
    expect(parsePercent("100.01")).toBeNull();
    expect(parsePercent("1.234")).toBeNull();
  });
  it("allows zero rupees only when asked", () => {
    expect(parseRupees("0")).toBeNull();
    expect(parseRupees("0", { allowZero: true })).toBe(0);
  });
});

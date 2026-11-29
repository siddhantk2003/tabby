import { describe as suite, expect, it } from "vitest";
import { describe, timeAgo, type ActivityItem } from "./activity-text";

const base: ActivityItem = {
  id: "1", kind: "expense_added", actorId: "a", actorName: "Aarav", title: "Dinner", amountPaise: 100,
  payerId: null, payerName: null, payeeId: null, payeeName: null,
  groupId: "g", groupName: "Goa", expenseId: "e", createdAt: new Date().toISOString(),
};

suite("describe", () => {
  it("uses You for me", () => {
    expect(describe(base, "a")).toBe("You added “Dinner”");
    expect(describe(base, "z")).toBe("Aarav added “Dinner”");
  });
  it("describes payments from payer to payee", () => {
    const p = { ...base, kind: "settlement_added" as const, payerId: "a", payerName: "Aarav", payeeId: "b", payeeName: "Bo" };
    expect(describe(p, "b")).toBe("Aarav paid you");
    expect(describe(p, "a")).toBe("You paid Bo");
  });
  it("describes removals and edited payments", () => {
    expect(describe({ ...base, kind: "member_removed", subjectId: "q", subjectName: "Qasim" }, "z")).toBe("Aarav removed Qasim");
    expect(describe({ ...base, kind: "member_removed", subjectId: "z", subjectName: "Zed" }, "z")).toBe("Aarav removed you");
    expect(describe({ ...base, kind: "settlement_edited", payeeId: "b", payeeName: "Bo" }, "a")).toBe("You changed a payment to Bo");
  });
  it("falls back when a name is hidden", () => {
    expect(describe({ ...base, actorName: null }, "z")).toBe("Someone added “Dinner”");
  });
});

suite("timeAgo", () => {
  const now = Date.parse("2026-11-29T12:00:00Z");
  it("formats relative times", () => {
    expect(timeAgo("2026-11-29T11:59:30Z", now)).toBe("just now");
    expect(timeAgo("2026-11-29T11:55:00Z", now)).toBe("5 minutes ago");
    expect(timeAgo("2026-11-29T09:00:00Z", now)).toBe("3 hours ago");
    expect(timeAgo("2026-11-28T10:00:00Z", now)).toBe("yesterday");
    expect(timeAgo("2026-11-12T10:00:00Z", now)).toBe("12 Nov");
  });
});

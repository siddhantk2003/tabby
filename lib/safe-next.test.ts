import { describe, expect, it } from "vitest";
import { safeNext } from "./safe-next";

describe("safeNext", () => {
  it("keeps same-site paths", () => {
    expect(safeNext("/groups/abc?tab=balances")).toBe("/groups/abc?tab=balances");
  });
  it.each([null, undefined, "", "https://evil.com", "//evil.com", "/\\evil.com", "groups"])(
    "falls back to / for %s",
    (v) => expect(safeNext(v)).toBe("/"),
  );
});

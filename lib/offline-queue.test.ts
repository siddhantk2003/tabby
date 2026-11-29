import { describe, expect, it } from "vitest";
import { enqueue, mine, OfflineError, readQueue, syncQueue, type KV, type QueuedExpense } from "./offline-queue";

function memory(): KV {
  const m = new Map<string, string>();
  return { get: (k) => m.get(k) ?? null, set: (k, v) => void m.set(k, v) };
}
const item = (clientId: string, userId = "me", queuedAt = 1): QueuedExpense => ({
  clientId, userId, groupId: "g", groupName: "Goa", title: clientId, amountPaise: 100, draft: {}, queuedAt,
});

describe("offline queue", () => {
  it("keeps items per user and replaces by clientId", () => {
    const kv = memory();
    enqueue(kv, item("a"));
    enqueue(kv, item("a"));
    enqueue(kv, item("b", "someone-else"));
    expect(mine(kv, "me").map((i) => i.clientId)).toEqual(["a"]);
    expect(readQueue(kv)).toHaveLength(2);
  });

  it("sends oldest first and removes what was sent", async () => {
    const kv = memory();
    enqueue(kv, item("late", "me", 2));
    enqueue(kv, item("early", "me", 1));
    const order: string[] = [];
    const r = await syncQueue(kv, "me", async (i) => (order.push(i.clientId), { ok: true }));
    expect(order).toEqual(["early", "late"]);
    expect(r).toEqual({ sent: 2, failed: 0, offline: false });
    expect(readQueue(kv)).toEqual([]);
  });

  it("stops when offline and keeps the rest", async () => {
    const kv = memory();
    enqueue(kv, item("a", "me", 1));
    enqueue(kv, item("b", "me", 2));
    const r = await syncQueue(kv, "me", async (i) => {
      if (i.clientId === "b") throw new OfflineError();
      return { ok: true };
    });
    expect(r).toEqual({ sent: 1, failed: 0, offline: true });
    expect(readQueue(kv).map((i) => i.clientId)).toEqual(["b"]);
  });

  it("keeps refused items with the reason and doesn't resend them automatically", async () => {
    const kv = memory();
    enqueue(kv, item("a"));
    await syncQueue(kv, "me", async () => ({ ok: false, error: "They left the group" }));
    expect(readQueue(kv)[0]!.error).toBe("They left the group");
    let calls = 0;
    await syncQueue(kv, "me", async () => (calls++, { ok: true }));
    expect(calls).toBe(0);
  });

  it("never sends another user's items", async () => {
    const kv = memory();
    enqueue(kv, item("theirs", "other"));
    let calls = 0;
    await syncQueue(kv, "me", async () => (calls++, { ok: true }));
    expect(calls).toBe(0);
    expect(readQueue(kv)).toHaveLength(1);
  });

  it("pauses without marking anything failed when signed out", async () => {
    const kv = memory();
    enqueue(kv, item("a", "me", 1));
    enqueue(kv, item("b", "me", 2));
    const r = await syncQueue(kv, "me", async () => ({ ok: false, authExpired: true }));
    expect(r.authExpired).toBe(true);
    expect(readQueue(kv).map((i) => [i.clientId, i.error ?? null])).toEqual([["a", null], ["b", null]]);
  });

  it("survives corrupt storage", () => {
    const kv = memory();
    kv.set("tabby:offline-expenses", "{not json");
    expect(readQueue(kv)).toEqual([]);
  });
});

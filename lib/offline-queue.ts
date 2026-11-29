/**
 * Expenses added without signal wait here (on the device) until they can be sent.
 * Storage is injected so the logic can be unit-tested; the app uses localStorage.
 *
 * Items are tied to the user who created them: if someone else signs in on the same
 * phone, their sync never sends another person's expenses.
 */

export type QueuedExpense<D = unknown> = {
  clientId: string; // also sent to the server, which uses it to ignore repeats
  userId: string;
  groupId: string;
  groupName: string;
  title: string;
  amountPaise: number;
  draft: D;
  queuedAt: number;
  /** Set when the server refused it (not for network failures, which just retry later). */
  error?: string;
};

export interface KV {
  get(key: string): string | null;
  set(key: string, value: string): void;
}

const KEY = "tabby:offline-expenses";

export function readQueue(kv: KV): QueuedExpense[] {
  try {
    const parsed = JSON.parse(kv.get(KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function write(kv: KV, items: QueuedExpense[]) {
  kv.set(KEY, JSON.stringify(items));
}

export function enqueue(kv: KV, item: QueuedExpense) {
  const items = readQueue(kv).filter((i) => i.clientId !== item.clientId);
  write(kv, [...items, item]);
}

export function removeItem(kv: KV, clientId: string) {
  write(kv, readQueue(kv).filter((i) => i.clientId !== clientId));
}

export function clearError(kv: KV, clientId: string) {
  write(kv, readQueue(kv).map((i) => (i.clientId === clientId ? { ...i, error: undefined } : i)));
}

export function mine(kv: KV, userId: string) {
  return readQueue(kv).filter((i) => i.userId === userId);
}

/** Thrown by a sender when the network is unreachable: stop and retry later. */
export class OfflineError extends Error {}

export type SendResult = { ok: true } | { ok: false; error: string } | { ok: false; authExpired: true };

/**
 * Send this user's waiting expenses, oldest first.
 * - success: removed from the queue
 * - server refused: kept, with the reason (user can retry or discard)
 * - offline: stop; everything not yet sent stays queued
 */
export async function syncQueue(
  kv: KV,
  userId: string,
  send: (item: QueuedExpense) => Promise<SendResult>,
): Promise<{ sent: number; failed: number; offline: boolean; authExpired?: boolean }> {
  let sent = 0;
  let failed = 0;
  const pending = mine(kv, userId)
    .filter((i) => !i.error)
    .sort((a, b) => a.queuedAt - b.queuedAt);

  for (const item of pending) {
    let res: SendResult;
    try {
      res = await send(item);
    } catch (e) {
      if (e instanceof OfflineError) return { sent, failed, offline: true };
      res = { ok: false, error: "Something went wrong. Try again." };
    }
    if (res.ok) {
      removeItem(kv, item.clientId);
      sent++;
    } else if ("authExpired" in res) {
      // Signed out: nothing is wrong with the expense. Keep everything and wait for sign-in.
      return { sent, failed, offline: false, authExpired: true };
    } else {
      write(kv, readQueue(kv).map((i) => (i.clientId === item.clientId ? { ...i, error: res.error } : i)));
      failed++;
    }
  }
  return { sent, failed, offline: false };
}

/** Did this fetch/server-action call fail because we couldn't reach the server? */
export function isNetworkError(e: unknown): boolean {
  if (typeof navigator !== "undefined" && navigator.onLine === false) return true;
  return e instanceof TypeError; // fetch() rejects with TypeError when the network is down
}

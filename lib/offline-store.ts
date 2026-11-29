"use client";

import type { KV } from "./offline-queue";

/** localStorage as the queue's storage. Wrapped: private mode / blocked storage mustn't crash. */
export const localKV: KV = {
  get(key) {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch {
      /* storage full or blocked: nothing we can do */
    }
  },
};

export const QUEUE_EVENT = "tabby:offline-queue";
export const notifyQueueChanged = () => window.dispatchEvent(new Event(QUEUE_EVENT));

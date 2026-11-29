"use client";

import { useEffect } from "react";

const KEY = "tabby:warmed-at";
const EVERY_MS = 10 * 60 * 1000;

/**
 * Ask the service worker to save these pages in the background, so they open offline even if
 * this phone never visited them (e.g. "Add expense" for each group). At most every 10 minutes.
 */
export function WarmOfflinePages({ urls }: { urls: string[] }) {
  const key = urls.join("|");
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    const list = key.split("|");
    const warm = (force: boolean) => {
      if (!navigator.onLine) return;
      try {
        if (!force && Date.now() - Number(localStorage.getItem(KEY) ?? 0) < EVERY_MS) return;
      } catch {
        /* ignore */
      }
      navigator.serviceWorker.ready.then((reg) => {
        reg.active?.postMessage({ type: "warm", urls: list });
        try {
          localStorage.setItem(KEY, String(Date.now()));
        } catch {
          /* ignore */
        }
      });
    };
    warm(false);
    // A new service worker (app update) starts with empty caches: save everything again.
    const onNewWorker = () => warm(true);
    navigator.serviceWorker.addEventListener("controllerchange", onNewWorker);
    return () => navigator.serviceWorker.removeEventListener("controllerchange", onNewWorker);
  }, [key]);
  return null;
}

"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CloudUpload, LogIn, Loader2, RotateCcw, Trash2, WifiOff } from "lucide-react";
import { formatPaise } from "@/lib/money";
import { clearError, isNetworkError, mine, OfflineError, removeItem, syncQueue, type QueuedExpense } from "@/lib/offline-queue";
import { localKV, notifyQueueChanged, QUEUE_EVENT } from "@/lib/offline-store";
import { timeAgo } from "@/lib/activity-text";
import { isInstalledApp, isIOS } from "@/lib/platform";
import { useOnline } from "@/lib/use-online";
import { syncExpense, type ExpenseDraft } from "@/app/(app)/groups/[id]/expenses/actions";

/**
 * App-wide: registers the service worker, shows an offline banner, and sends expenses that were
 * saved on this phone without signal as soon as it can (on load, when back online, when the
 * app comes to the foreground).
 */
/** A page rendered longer ago than this when it loads must be a copy saved on the phone. */
const STALE_MS = 10 * 60 * 1000;

export function OfflineSync({ userId, renderedAt }: { userId: string; renderedAt: number }) {
  const online = useOnline();
  const router = useRouter();
  const [items, setItems] = useState<QueuedExpense<ExpenseDraft>[]>([]);
  const [syncing, setSyncing] = useState(false);
  const [signedOut, setSignedOut] = useState(false);
  // Safari (not the Home Screen app) deletes a site's stored data after ~7 days without use.
  const [iosBrowser, setIosBrowser] = useState(false);
  // Set when this page came from the phone's saved copies (see STALE_MS).
  const [savedCopyAt, setSavedCopyAt] = useState<number | null>(null);
  const pathname = usePathname();
  const busy = useRef(false);

  const reload = useCallback(() => setItems(mine(localKV, userId) as QueuedExpense<ExpenseDraft>[]), [userId]);

  const sync = useCallback(async () => {
    if (busy.current || !navigator.onLine || mine(localKV, userId).every((i) => i.error)) return;
    busy.current = true;
    setSyncing(true);
    try {
      const res = await syncQueue(localKV, userId, async (item) => {
        try {
          return await syncExpense(item.draft as ExpenseDraft);
        } catch (e) {
          if (isNetworkError(e)) throw new OfflineError();
          throw e;
        }
      });
      setSignedOut(!!res.authExpired);
      if (res.sent > 0) router.refresh();
    } finally {
      busy.current = false;
      setSyncing(false);
      reload();
    }
  }, [userId, router, reload]);

  // Service worker: production only (in dev it would cache pages while you're editing them).
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    if (process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    } else {
      // A worker left over from testing a production build on localhost would serve stale code
      // in dev. Remove it and its caches.
      navigator.serviceWorker.getRegistrations().then((regs) => regs.forEach((r) => r.unregister()));
      caches.keys().then((keys) => keys.filter((k) => k.startsWith("tabby-")).forEach((k) => caches.delete(k)));
    }
  }, []);

  // Only on a full page load: the layout stays mounted across in-app navigation, so checking
  // later would wrongly flag fresh pages.
  useEffect(() => {
    if (Date.now() - renderedAt > STALE_MS) setSavedCopyAt(renderedAt);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    setIosBrowser(isIOS() && !isInstalledApp());
    // Ask the browser not to clear our saved pages and queued expenses under storage pressure.
    navigator.storage?.persist?.().catch(() => {});
  }, []);

  useEffect(() => {
    reload();
    const onQueue = () => {
      reload();
      void sync();
    };
    const onVisible = () => document.visibilityState === "visible" && void sync();
    window.addEventListener(QUEUE_EVENT, onQueue);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener(QUEUE_EVENT, onQueue);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [reload, sync]);

  useEffect(() => {
    if (online) void sync();
    // Drives the CSS rule that disables buttons marked data-needs-online.
    if (online) delete document.documentElement.dataset.offline;
    else document.documentElement.dataset.offline = "";
  }, [online, sync]);

  if (online && items.length === 0 && !savedCopyAt) return null;

  const waiting = items.filter((i) => !i.error);
  const failed = items.filter((i) => i.error);

  return (
    <div className="mb-4 space-y-2">
      {online && savedCopyAt && (
        <div role="status" className="flex flex-wrap items-center justify-between gap-2 rounded-card bg-surface-2 px-4 py-3 text-sm">
          <p className="text-muted">
            Showing a copy saved on this phone <span className="text-fg">{timeAgo(new Date(savedCopyAt).toISOString())}</span>.
          </p>
          <button type="button" onClick={() => location.reload()} className="text-xs font-semibold text-accent">
            Refresh
          </button>
        </div>
      )}

      {!online && (
        <div role="status" className="flex items-start gap-3 rounded-card bg-surface-2 px-4 py-3 text-sm">
          <WifiOff className="mt-0.5 size-4 shrink-0 text-muted" />
          <p>
            <span className="font-semibold">You&apos;re offline.</span>{" "}
            <span className="text-muted">
              Showing what this phone saved
              {savedCopyAt ? ` ${timeAgo(new Date(savedCopyAt).toISOString())}` : " on your last visit"}. You can
              still add expenses; they&apos;ll sync when
              you&apos;re back online. Settling up, marking paid and editing need a connection.
            </span>
          </p>
        </div>
      )}

      {signedOut && waiting.length > 0 && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-card bg-negative/10 px-4 py-3 text-sm">
          <p>
            <span className="font-semibold">You&apos;ve been signed out.</span>{" "}
            <span className="text-muted">Sign in again and your saved expenses will sync. Nothing is lost.</span>
          </p>
          <Link
            href={`/login?reason=signed-out&next=${encodeURIComponent(pathname)}`}
            className="flex items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-accent-fg"
          >
            <LogIn className="size-3.5" /> Sign in
          </Link>
        </div>
      )}

      {waiting.length > 0 && (
        <div role="status" className="rounded-card bg-accent/10 px-4 py-3 text-sm">
          <p className="flex items-center gap-2 font-semibold">
            {syncing ? <Loader2 className="size-4 animate-spin" /> : <CloudUpload className="size-4 text-accent" />}
            {waiting.length} {waiting.length === 1 ? "expense" : "expenses"} saved on this phone,{" "}
            {syncing
              ? "syncing…"
              : signedOut
                ? "will sync after you sign in"
                : online
                  ? "waiting to sync"
                  : "will sync when you're online"}
          </p>
          {iosBrowser && (
            <p className="mt-2 rounded-lg bg-bg/40 px-3 py-2 text-xs">
              On iPhone, Safari may delete expenses saved on this phone if you don&apos;t open tabby for about a
              week. Open it again when you have signal, or add it to your Home Screen (Share → Add to Home Screen),
              where this doesn&apos;t happen.
            </p>
          )}
          <ul className="mt-2 space-y-1 text-muted">
            {waiting.map((i) => (
              <li key={i.clientId} className="flex justify-between gap-3">
                <span className="truncate">
                  {i.title} <span className="text-xs">· {i.groupName}</span>
                </span>
                <span className="tabular-nums">{formatPaise(i.amountPaise)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {failed.map((i) => (
        <div key={i.clientId} role="alert" className="rounded-card border border-negative/40 bg-negative/10 px-4 py-3 text-sm">
          <p className="font-semibold">
            Couldn&apos;t save &ldquo;{i.title}&rdquo; ({formatPaise(i.amountPaise)}, {i.groupName})
          </p>
          <p className="mt-0.5 text-muted">{i.error}</p>
          <div className="mt-2 flex gap-2">
            <button
              type="button"
              onClick={() => {
                clearError(localKV, i.clientId);
                notifyQueueChanged();
              }}
              className="flex items-center gap-1.5 rounded-lg bg-surface-2 px-3 py-1.5 text-xs font-semibold hover:text-accent"
            >
              <RotateCcw className="size-3.5" /> Retry
            </button>
            <button
              type="button"
              onClick={() => {
                removeItem(localKV, i.clientId);
                notifyQueueChanged();
              }}
              className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs text-muted hover:text-negative"
            >
              <Trash2 className="size-3.5" /> Discard
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}

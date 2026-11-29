"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { Check, Copy, Smartphone, X } from "lucide-react";
import { formatPaise } from "@/lib/money";
import { upiLink } from "@/lib/settle";

type Stage = "idle" | "opening" | "ask" | "no-app";

const STORE_KEY = "tabby:pending-upi";
const MAX_AGE_MS = 30 * 60 * 1000; // stop asking about a payment after 30 minutes

/**
 * "Pay via UPI": copies the payee's UPI ID, opens the UPI app with the amount filled in, and
 * when the user comes back asks whether the payment went through, offering to mark it paid.
 * The UPI app can't tell us if the payment succeeded, so the user always confirms.
 */
export function UpiPayButton({
  id,
  upiId,
  payeeName,
  amountPaise,
  note,
  onMarkPaid,
  label = "Pay via UPI",
  compact = false,
}: {
  /** Stable key for this payment, used to resume the question after a page reload. */
  id: string;
  upiId: string;
  payeeName: string;
  amountPaise: number;
  note: string;
  onMarkPaid: () => Promise<{ error?: string } | void>;
  label?: string;
  /** Icon-only button (used per expense row). */
  compact?: boolean;
}) {
  const [stage, setStage] = useState<Stage>("idle");
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const leftPage = useRef(false);
  const href = upiLink({ upiId, name: payeeName, amountPaise, note });
  const firstName = payeeName.split(" ")[0];

  const remember = (on: boolean) => {
    try {
      if (on) sessionStorage.setItem(STORE_KEY, JSON.stringify({ id, at: Date.now() }));
      else if (JSON.parse(sessionStorage.getItem(STORE_KEY) ?? "null")?.id === id) sessionStorage.removeItem(STORE_KEY);
    } catch {
      /* private mode etc.: the in-memory flow still works */
    }
  };

  // Resume after a reload: the browser may have dropped the page while the UPI app was open.
  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(STORE_KEY) ?? "null");
      if (saved?.id === id && Date.now() - saved.at < MAX_AGE_MS) setStage("ask");
    } catch {
      /* ignore */
    }
  }, [id]);

  // Coming back from the UPI app => ask.
  useEffect(() => {
    if (stage !== "opening") return;
    const onVisibility = () => {
      if (document.visibilityState === "hidden") leftPage.current = true;
      else if (leftPage.current) setStage("ask");
    };
    document.addEventListener("visibilitychange", onVisibility);
    // If the page never lost focus, no UPI app opened (laptop, or no app installed).
    const t = setTimeout(() => {
      if (!leftPage.current) setStage("no-app");
    }, 2500);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      clearTimeout(t);
    };
  }, [stage]);

  const copy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(upiId);
      setCopied(true);
    } catch {
      setCopied(false); // clipboard blocked; the ID is still shown in the message
    }
  }, [upiId]);

  function onClick() {
    // Don't preventDefault: the browser follows the upi:// link right after this.
    void copy();
    leftPage.current = false;
    setError("");
    setStage("opening");
    remember(true);
  }

  function close() {
    remember(false);
    setStage("idle");
  }

  function markPaid() {
    setError("");
    start(async () => {
      const res = await onMarkPaid();
      if (res && "error" in res && res.error) setError(res.error);
      else close();
    });
  }

  return (
    <>
      {compact ? (
        <a
          href={href}
          onClick={onClick}
          aria-label={`Pay ${formatPaise(amountPaise)} to ${payeeName} via UPI`}
          className="grid size-8 shrink-0 place-items-center rounded-lg bg-surface-2 text-accent"
        >
          <Smartphone className="size-4" />
        </a>
      ) : (
        <a
          href={href}
          onClick={onClick}
          className="flex items-center gap-2 rounded-xl bg-accent px-3 py-2 text-sm font-semibold text-accent-fg"
        >
          <Smartphone className="size-4" /> {label}
        </a>
      )}

      {stage !== "idle" && (
        <div
          role={stage === "opening" ? "status" : "dialog"}
          aria-live="polite"
          aria-label="UPI payment"
          className="fixed inset-x-3 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-30 mx-auto max-w-md rounded-card border border-line bg-surface-2 p-4 shadow-xl shadow-black/50 md:bottom-6"
        >
          <button type="button" onClick={close} aria-label="Dismiss" className="absolute top-3 right-3 text-muted hover:text-fg">
            <X className="size-4" />
          </button>

          {stage === "opening" && (
            <p className="pr-6 text-sm">
              <span className="inline-flex items-center gap-1 font-semibold">
                {copied ? <Check className="size-4 text-positive" /> : <Copy className="size-4" />}
                {copied ? `${firstName}'s UPI ID copied` : `${firstName}'s UPI ID`}
              </span>
              <span className="mt-0.5 block font-mono text-xs text-muted">{upiId}</span>
              <span className="mt-1 block text-muted">Opening your UPI app with {formatPaise(amountPaise)} filled in…</span>
            </p>
          )}

          {stage === "no-app" && (
            <div className="pr-6 text-sm">
              <p className="font-semibold">No UPI app opened on this device</p>
              <p className="mt-1 text-muted">
                {copied ? "The UPI ID is copied: " : "Pay to "}
                <span className="font-mono text-fg">{upiId}</span>. Send {formatPaise(amountPaise)} from your phone, then
                mark it paid here.
              </p>
            </div>
          )}

          {stage === "ask" && (
            <p className="pr-6 text-sm font-semibold">
              Did your {formatPaise(amountPaise)} payment to {firstName} go through?
            </p>
          )}

          {(stage === "ask" || stage === "no-app") && (
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                data-needs-online
                type="button"
                disabled={pending}
                onClick={markPaid}
                className="flex items-center gap-1.5 rounded-xl bg-accent px-3 py-2 text-sm font-semibold text-accent-fg disabled:opacity-60"
              >
                <Check className="size-4" /> {pending ? "Saving…" : stage === "ask" ? "Yes, mark as paid" : "Mark as paid"}
              </button>
              <button type="button" onClick={close} className="rounded-xl px-3 py-2 text-sm text-muted hover:text-fg">
                Not yet
              </button>
            </div>
          )}
          {error && <p role="alert" className="mt-2 text-sm text-negative">{error}</p>}
        </div>
      )}
    </>
  );
}

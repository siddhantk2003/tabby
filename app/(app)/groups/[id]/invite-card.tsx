"use client";

import { useState, useTransition } from "react";
import { Check, Copy, RefreshCw, Share2 } from "lucide-react";
import { regenerateInvite } from "../actions";

export function InviteCard({
  groupId,
  groupName,
  code,
  isOwner,
}: {
  groupId: string;
  groupName: string;
  code: string;
  isOwner: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const url = `${process.env.NEXT_PUBLIC_SITE_URL ?? ""}/join/${code}`;

  async function copy() {
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  async function share() {
    if (navigator.share) {
      await navigator.share({ title: `Join ${groupName} on splityy`, url }).catch(() => {});
    } else {
      await copy();
    }
  }

  function regenerate() {
    if (!confirm("Make a new invite link? The current link will stop working.")) return;
    startTransition(async () => {
      const res = await regenerateInvite(groupId);
      setError(res.error ?? "");
    });
  }

  return (
    <div className="rounded-card bg-surface p-5">
      <p className="font-semibold">Invite friends</p>
      <p className="mt-1 text-sm text-muted">Anyone with this link can join after signing in.</p>
      <div className="mt-4 flex items-center gap-2 rounded-xl bg-surface-2 p-2 pl-3">
        <code className="min-w-0 flex-1 truncate text-sm">{url}</code>
        <button
          onClick={copy}
          aria-label="Copy invite link"
          className="rounded-lg p-2 text-muted hover:bg-surface hover:text-fg"
        >
          {copied ? <Check className="size-4 text-positive" /> : <Copy className="size-4" />}
        </button>
      </div>
      <div className="mt-3 flex gap-2">
        <button
          onClick={share}
          className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-accent-fg"
        >
          <Share2 className="size-4" /> Share link
        </button>
        {isOwner && (
          <button data-needs-online
            onClick={regenerate}
            disabled={pending}
            aria-label="Make a new invite link"
            title="Make a new invite link"
            className="rounded-xl bg-surface-2 px-3 text-muted hover:text-fg disabled:opacity-60"
          >
            <RefreshCw className={`size-4 ${pending ? "animate-spin" : ""}`} />
          </button>
        )}
      </div>
      {error && <p role="alert" className="mt-2 text-sm text-negative">{error}</p>}
    </div>
  );
}

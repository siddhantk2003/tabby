"use client";

import { useEffect, useState } from "react";
import { receiptUrl } from "@/lib/receipt-upload";

/** Read-only receipt thumbnail (private bucket, so it needs a short-lived signed URL). */
export function ReceiptView({ path }: { path: string }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    receiptUrl(path).then((u) => live && setUrl(u));
    return () => {
      live = false;
    };
  }, [path]);
  if (!url) return <div className="h-32 w-24 animate-pulse rounded-xl bg-surface-2" />;
  return (
    <a href={url} target="_blank" rel="noreferrer">
      {/* eslint-disable-next-line @next/next/no-img-element -- signed URL, no optimisation wanted */}
      <img src={url} alt="Receipt" className="h-32 rounded-xl border border-line object-cover" />
    </a>
  );
}

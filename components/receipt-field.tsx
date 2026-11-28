"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, Loader2, X } from "lucide-react";
import { receiptUrl, uploadReceipt } from "@/lib/receipt-upload";

/** Pick/take a receipt photo, upload it right away, report the storage path (or null when removed). */
export function ReceiptField({
  groupId,
  value,
  onChange,
}: {
  groupId: string;
  value: string | null;
  onChange: (path: string | null) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // Show an existing receipt when editing.
  useEffect(() => {
    let live = true;
    if (value && !preview) receiptUrl(value).then((u) => live && setPreview(u));
    return () => {
      live = false;
    };
  }, [value, preview]);

  async function pick(file: File | undefined) {
    if (!file) return;
    setError("");
    setBusy(true);
    try {
      const path = await uploadReceipt(groupId, file);
      setPreview(URL.createObjectURL(file));
      onChange(path);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed.");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <div>
      <p className="text-sm text-muted">Receipt (optional)</p>
      <input
        ref={input}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        aria-label="Receipt photo"
        onChange={(e) => pick(e.target.files?.[0])}
      />
      {value && preview ? (
        <div className="relative mt-2 inline-block">
          <a href={preview} target="_blank" rel="noreferrer">
            {/* eslint-disable-next-line @next/next/no-img-element -- signed/blob URLs, no optimisation wanted */}
            <img src={preview} alt="Receipt" className="h-32 rounded-xl border border-line object-cover" />
          </a>
          <button
            type="button"
            aria-label="Remove receipt"
            onClick={() => {
              setPreview(null);
              onChange(null);
            }}
            className="absolute -top-2 -right-2 grid size-7 place-items-center rounded-full bg-surface-2 text-muted hover:text-negative"
          >
            <X className="size-4" />
          </button>
        </div>
      ) : (
        <button
          type="button"
          disabled={busy}
          onClick={() => input.current?.click()}
          className="mt-2 flex items-center gap-2 rounded-xl border border-dashed border-line px-4 py-3 text-sm text-muted hover:text-fg disabled:opacity-60"
        >
          {busy ? <Loader2 className="size-4 animate-spin" /> : <Camera className="size-4" />}
          {busy ? "Uploading…" : "Add a photo"}
        </button>
      )}
      {error && <p role="alert" className="mt-2 text-sm text-negative">{error}</p>}
    </div>
  );
}

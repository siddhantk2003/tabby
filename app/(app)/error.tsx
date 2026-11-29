"use client";

import { useEffect, useState } from "react";
import { RotateCcw, WifiOff } from "lucide-react";

/** Safety net for the signed-in pages: a request failed (most often: no signal). */
export default function AppError({ reset }: { error: Error; reset: () => void }) {
  const [offline, setOffline] = useState(false);
  useEffect(() => setOffline(!navigator.onLine), []);

  return (
    <div className="mx-auto max-w-sm py-16 text-center">
      <WifiOff className="mx-auto size-10 text-muted" />
      <h1 className="mt-4 text-2xl font-bold tracking-tight">
        {offline ? "That needs a connection" : "Something went wrong"}
      </h1>
      <p className="mt-2 text-muted">
        {offline
          ? "You're offline. Adding expenses still works; everything else will be back when you are."
          : "It might be a weak connection. Try again in a moment."}
      </p>
      <button
        type="button"
        onClick={reset}
        className="mt-6 inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2.5 font-semibold text-accent-fg"
      >
        <RotateCcw className="size-4" /> Try again
      </button>
    </div>
  );
}

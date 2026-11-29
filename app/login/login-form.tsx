"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

/**
 * Email sign-in links need a real email service in production (Supabase's built-in email only
 * reaches the project's own team), so they're off unless NEXT_PUBLIC_ENABLE_EMAIL_LOGIN=true.
 * Locally, emails land in Mailpit, so .env.local turns it on.
 */
const EMAIL_LOGIN = process.env.NEXT_PUBLIC_ENABLE_EMAIL_LOGIN === "true";

export function LoginForm({ next }: { next: string }) {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [message, setMessage] = useState("");

  // Computed on click: `window` doesn't exist during server render.
  const redirectTo = () =>
    `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;

  async function signInWithGoogle() {
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: redirectTo() },
    });
    if (error) {
      setStatus("error");
      setMessage(error.message);
    }
  }

  async function sendMagicLink(e: React.FormEvent) {
    e.preventDefault();
    setStatus("sending");
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: redirectTo() },
    });
    if (error) {
      setStatus("error");
      setMessage(error.message);
    } else {
      setStatus("sent");
    }
  }

  if (status === "sent") {
    return (
      <div className="rounded-card bg-surface p-6 text-center">
        <p className="font-semibold">Check your inbox</p>
        <p className="mt-1 text-sm text-muted">
          We sent a sign-in link to <span className="text-fg">{email}</span>.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <button
        type="button"
        onClick={signInWithGoogle}
        className="w-full rounded-xl bg-fg px-4 py-3 font-semibold text-bg transition hover:opacity-90"
      >
        Continue with Google
      </button>

      {EMAIL_LOGIN && (
        <>
      <div className="flex items-center gap-3 text-xs text-muted">
        <span className="h-px flex-1 bg-line" />
        or
        <span className="h-px flex-1 bg-line" />
      </div>

      <form onSubmit={sendMagicLink} className="space-y-3">
        <label htmlFor="email" className="sr-only">
          Email
        </label>
        <input
          id="email"
          type="email"
          required
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-full rounded-xl border border-line bg-surface px-4 py-3 outline-none placeholder:text-muted focus:border-accent"
        />
        <button
          type="submit"
          disabled={status === "sending"}
          className="w-full rounded-xl bg-accent px-4 py-3 font-semibold text-accent-fg transition hover:opacity-90 disabled:opacity-60"
        >
          {status === "sending" ? "Sending…" : "Email me a sign-in link"}
        </button>
      </form>
        </>
      )}

      {status === "error" && (
        <p role="alert" className="text-sm text-negative">
          {message}
        </p>
      )}
    </div>
  );
}

"use client";

import { useActionState } from "react";
import { saveProfile, type ProfileState } from "./actions";

export function ProfileForm({ name, upiId, email }: { name: string; upiId: string | null; email: string }) {
  const [state, action, pending] = useActionState<ProfileState, FormData>(saveProfile, {});
  const input =
    "mt-2 w-full rounded-xl border border-line bg-surface px-4 py-3 outline-none placeholder:text-muted focus:border-accent";

  return (
    <form action={action} className="space-y-5">
      <div>
        <label htmlFor="name" className="text-sm text-muted">Name</label>
        <input id="name" name="name" required maxLength={60} defaultValue={name} className={input} />
      </div>
      <div>
        <label htmlFor="upi_id" className="text-sm text-muted">UPI ID</label>
        <input id="upi_id" name="upi_id" placeholder="yourname@okaxis" defaultValue={upiId ?? ""}
          autoCapitalize="none" autoCorrect="off" spellCheck={false} className={input} />
        <p className="mt-1.5 text-xs text-muted">
          Friends who owe you get a one-tap &ldquo;Pay via UPI&rdquo; button with your ID and the amount filled in.
        </p>
      </div>
      <div>
        <p className="text-sm text-muted">Email</p>
        <p className="mt-2 text-sm">{email}</p>
      </div>
      {state.error && <p role="alert" className="text-sm text-negative">{state.error}</p>}
      {state.saved && !state.error && <p role="status" className="text-sm text-positive">Saved.</p>}
      <button data-needs-online disabled={pending}
        className="w-full rounded-xl bg-accent px-4 py-3 font-semibold text-accent-fg disabled:opacity-60">
        {pending ? "Saving…" : "Save"}
      </button>
    </form>
  );
}

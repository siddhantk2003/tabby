"use client";

import { useActionState, useState } from "react";
import { createGroup, type FormState } from "../actions";

const ICONS = ["🎒", "🏖️", "🏔️", "🍕", "☕", "🏠", "🎉", "🚗", "✈️", "🍻"];

export function NewGroupForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(createGroup, {});
  const [icon, setIcon] = useState(ICONS[0]);

  return (
    <form action={action} className="space-y-6">
      <div>
        <label htmlFor="name" className="text-sm text-muted">
          Group name
        </label>
        <input
          id="name"
          name="name"
          required
          maxLength={50}
          autoFocus
          placeholder="Goa, going, gone"
          className="mt-2 w-full rounded-xl border border-line bg-surface px-4 py-3 outline-none placeholder:text-muted focus:border-accent"
        />
      </div>

      <fieldset>
        <legend className="text-sm text-muted">Icon</legend>
        <input type="hidden" name="icon" value={icon} />
        <div className="mt-2 flex flex-wrap gap-2">
          {ICONS.map((i) => (
            <button data-needs-online
              key={i}
              type="button"
              aria-label={`Use ${i}`}
              aria-pressed={icon === i}
              onClick={() => setIcon(i)}
              className={`grid size-11 place-items-center rounded-xl text-xl transition ${
                icon === i ? "bg-accent/20 ring-2 ring-accent" : "bg-surface hover:bg-surface-2"
              }`}
            >
              {i}
            </button>
          ))}
        </div>
      </fieldset>

      {state.error && (
        <p role="alert" className="text-sm text-negative">
          {state.error}
        </p>
      )}

      <button data-needs-online
        disabled={pending}
        className="w-full rounded-xl bg-accent px-4 py-3 font-semibold text-accent-fg disabled:opacity-60"
      >
        {pending ? "Creating…" : "Create group"}
      </button>
    </form>
  );
}

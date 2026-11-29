"use client";

import { useActionState, useState } from "react";
import { GROUP_ICONS } from "@/lib/group-icons";
import { updateGroup, type FormState } from "../../actions";

export function EditGroupForm({ groupId, name, icon: current }: { groupId: string; name: string; icon: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(updateGroup.bind(null, groupId), {});
  const [icon, setIcon] = useState(current);
  const icons = GROUP_ICONS.includes(current) ? GROUP_ICONS : [current, ...GROUP_ICONS];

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
          defaultValue={name}
          className="mt-2 w-full rounded-xl border border-line bg-surface px-4 py-3 outline-none placeholder:text-muted focus:border-accent"
        />
      </div>

      <fieldset>
        <legend className="text-sm text-muted">Icon</legend>
        <input type="hidden" name="icon" value={icon} />
        <div className="mt-2 flex flex-wrap gap-2">
          {icons.map((i) => (
            <button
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

      <button
        data-needs-online
        disabled={pending}
        className="w-full rounded-xl bg-accent px-4 py-3 font-semibold text-accent-fg disabled:opacity-60"
      >
        {pending ? "Saving…" : "Save changes"}
      </button>
    </form>
  );
}

"use client";

import { useActionState } from "react";
import { addUserAction, type ActionState } from "@/app/actions";

export function AddUserForm() {
  const [state, action, pending] = useActionState<ActionState, FormData>(addUserAction, {});
  return (
    <form action={action} className="flex flex-col gap-2 sm:flex-row sm:items-start">
      <div className="flex flex-col gap-1">
        <input
          name="username"
          required
          placeholder="MAL username"
          aria-label="MyAnimeList username"
          className="rounded-md border border-black/15 bg-transparent px-3 py-2 dark:border-white/20"
        />
        {state.error && <p className="text-sm text-red-600 dark:text-red-400">{state.error}</p>}
      </div>
      <button
        disabled={pending}
        className="rounded-md bg-foreground px-4 py-2 text-background disabled:opacity-50"
      >
        {pending ? "Fetching list…" : "Add / view"}
      </button>
    </form>
  );
}

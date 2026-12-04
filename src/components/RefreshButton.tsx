"use client";

import { useActionState } from "react";
import { refreshUserAction, type ActionState } from "@/app/actions";

export function RefreshButton({ username }: { username: string }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(
    refreshUserAction.bind(null, username),
    {},
  );
  return (
    <form action={action} className="flex items-center gap-3">
      <button
        disabled={pending}
        className="rounded-md border border-black/15 px-3 py-1.5 text-sm disabled:opacity-50 dark:border-white/20"
      >
        {pending ? "Refreshing…" : "Refresh from MAL"}
      </button>
      {state.error && <span className="text-sm text-red-600 dark:text-red-400">{state.error}</span>}
      {state.message && <span className="text-sm text-muted">{state.message}</span>}
    </form>
  );
}

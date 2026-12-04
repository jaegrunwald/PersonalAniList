"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { Entry, ListStatus } from "@/lib/types";
import { addAnimeToListAction, removeListEntryAction, searchAnimeAction, updateListEntryAction } from "@/app/actions";
import { ListStatusTabs, type ListSort, type ListStatusFilter } from "./ListManagerStatusTabs";

interface SearchResult { node: { id: number; title: string; main_picture?: { medium?: string } } }

export function ListManager({ username, entries, status = "all", sort = "title" }: {
  username: string;
  entries: Entry[];
  status?: ListStatusFilter;
  sort?: ListSort;
}) {
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);

  function save(action: () => Promise<{ error?: string; message?: string }>) {
    setError(""); setMessage("");
    startTransition(async () => {
      const result = await action();
      if (result.error) setError(result.error); else setMessage(result.message ?? "Saved.");
    });
  }

  function search() {
    setError(""); setResults([]);
    startTransition(async () => {
      const result = await searchAnimeAction(username, query);
      if (result.error) setError(result.error);
      else setResults((result.results ?? []) as SearchResult[]);
    });
  }

  const counts: Record<ListStatusFilter, number> = {
    all: entries.length,
    watching: entries.filter((entry) => entry.status === "watching").length,
    completed: entries.filter((entry) => entry.status === "completed").length,
    on_hold: entries.filter((entry) => entry.status === "on_hold").length,
    dropped: entries.filter((entry) => entry.status === "dropped").length,
    plan_to_watch: entries.filter((entry) => entry.status === "plan_to_watch").length,
  };

  const visibleEntries = entries
    .filter((entry) => status === "all" || entry.status === status)
    .sort((a, b) => {
      if (sort === "score") return b.score - a.score || a.title.localeCompare(b.title);
      if (sort === "updated") return (b.updatedAt?.getTime() ?? 0) - (a.updatedAt?.getTime() ?? 0) || a.title.localeCompare(b.title);
      return a.title.localeCompare(b.title);
    });

  return (
    <section className="rounded-xl border border-line p-5">
      <h2 className="text-lg font-semibold">Edit list</h2>
      <div className="mt-4 flex gap-2">
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search for an anime" className="min-w-0 flex-1 rounded-md border border-line bg-transparent px-3 py-2" />
        <button type="button" onClick={search} disabled={pending} className="rounded-md border border-line px-3 py-2 disabled:opacity-50">Search</button>
      </div>

      {results.length > 0 && (
        <ul className="mt-3 max-h-64 overflow-y-auto border-t border-line">
          {results.map((result) => (
            <li key={result.node.id} className="flex items-center gap-3 border-b border-line py-2">
              <span className="flex-1 text-sm">{result.node.title}</span>
              <button type="button" disabled={pending} onClick={() => save(() => addAnimeToListAction(username, result.node.id, "plan_to_watch", 0, 0))} className="rounded-md border border-line px-2 py-1 text-sm disabled:opacity-50">Add</button>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-5">
        <ListStatusTabs status={status} sort={sort} counts={counts} />
        <div className="mt-3 flex items-center justify-between gap-3">
          <span className="text-sm text-muted">{visibleEntries.length} shows</span>
          <label className="text-sm text-muted">Sort
            <select value={sort} onChange={(event) => {
              const nextSort = event.target.value as ListSort;
              const params = new URLSearchParams(window.location.search);
              if (nextSort === "title") params.delete("sort"); else params.set("sort", nextSort);
              router.push(`${window.location.pathname}${params.size ? `?${params}` : ""}`);
            }} className="ml-2 rounded-md border border-line bg-background px-2 py-1.5">
              <option value="title">Title A–Z</option>
              <option value="score">Score high–low</option>
              <option value="updated">Most recently updated</option>
            </select>
          </label>
        </div>
      </div>

      <div className="mt-3 space-y-2">
        {visibleEntries.map((entry) => (
          <EditRow key={entry.animeId} entry={entry} username={username} pending={pending} save={save} />
        ))}
      </div>
      {pending && <p className="mt-3 text-sm text-muted">Saving…</p>}
      {message && <p className="mt-3 text-sm text-[var(--viz-pos)]">{message}</p>}
      {error && <p className="mt-3 text-sm text-[var(--viz-neg)]">{error}</p>}
    </section>
  );
}

function EditRow({ entry, username, pending, save }: {
  entry: Entry; username: string; pending: boolean;
  save: (action: () => Promise<{ error?: string; message?: string }>) => void;
}) {
  const [status, setStatus] = useState<ListStatus>(entry.status);
  const [score, setScore] = useState(entry.score);
  const [episodes, setEpisodes] = useState(entry.episodesWatched);

  return (
    <div className="grid gap-2 border-t border-line py-3 md:grid-cols-[minmax(0,1fr)_160px_90px_110px_auto_auto] md:items-center">
      <span className="truncate text-sm">{entry.title}</span>
      <select value={status} onChange={(e) => setStatus(e.target.value as ListStatus)} className="rounded-md border border-line bg-background px-2 py-1.5 text-sm">
        <option value="watching">Watching</option><option value="completed">Completed</option><option value="on_hold">On hold</option><option value="dropped">Dropped</option><option value="plan_to_watch">Plan to watch</option>
      </select>
      <label className="text-sm text-muted">Score
        <input type="number" min={0} max={10} value={score} onChange={(e) => setScore(Number(e.target.value))} className="mt-1 w-full rounded-md border border-line bg-transparent px-2 py-1.5" />
      </label>
      <label className="text-sm text-muted">Episodes
        <input type="number" min={0} max={entry.numEpisodes ?? undefined} value={episodes} onChange={(e) => setEpisodes(Number(e.target.value))} className="mt-1 w-full rounded-md border border-line bg-transparent px-2 py-1.5" />
      </label>
      <button type="button" disabled={pending} onClick={() => save(() => updateListEntryAction(username, entry.animeId, status, score, episodes))} className="rounded-md border border-line px-3 py-1.5 text-sm disabled:opacity-50">Save</button>
      <button type="button" disabled={pending} onClick={() => save(() => removeListEntryAction(username, entry.animeId))} className="px-2 py-1.5 text-sm text-[var(--viz-neg)] disabled:opacity-50">Remove</button>
    </div>
  );
}

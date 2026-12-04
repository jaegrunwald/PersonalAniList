"use client";

import { useState, useTransition } from "react";
import { addAnimeToListAction } from "@/app/actions";

export interface RecommendationCardData {
  id: number;
  title: string;
  picture: string | null;
  mean: number | null;
  numEpisodes: number | null;
  reason: string;
}

export function RecommendationCard({ username, anime, onAdded }: {
  username: string;
  anime: RecommendationCardData;
  onAdded?: (id: number) => void;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");

  return (
    <article className="flex flex-col overflow-hidden rounded-xl border border-line">
      {anime.picture ? <img src={anime.picture} alt="" className="h-48 w-full object-cover" /> : <div className="h-48 bg-line" />}
      <div className="flex flex-1 flex-col p-4">
        <h3 className="font-semibold">{anime.title}</h3>
        <p className="mt-1 text-sm text-muted">MAL mean: {anime.mean?.toFixed(2) ?? "—"}{anime.numEpisodes ? ` · ${anime.numEpisodes} eps` : ""}</p>
        <p className="mt-3 flex-1 text-sm text-muted">{anime.reason}</p>
        {error && <p className="mt-2 text-sm text-[var(--viz-neg)]">{error}</p>}
        <button
          type="button"
          disabled={pending}
          onClick={() => {
            setError("");
            startTransition(async () => {
              const result = await addAnimeToListAction(username, anime.id, "plan_to_watch", 0, 0);
              if (result.error) setError(result.error);
              else onAdded?.(anime.id);
            });
          }}
          className="mt-4 rounded-md border border-line px-3 py-2 text-sm hover:bg-line/40 disabled:opacity-50"
        >
          {pending ? "Adding…" : "Add to Plan to Watch"}
        </button>
      </div>
    </article>
  );
}

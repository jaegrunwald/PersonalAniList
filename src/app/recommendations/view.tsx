"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { RecommendationCard, type RecommendationCardData } from "@/components/RecommendationCard";
import type { RankedCandidate } from "@/lib/recommend";

export function RecommendationsView({ username, candidates, planToWatch, enoughData, media = "all", maxEpisodes }: {
  username: string;
  candidates: RankedCandidate[];
  planToWatch: RankedCandidate[];
  enoughData: boolean;
  media?: string;
  maxEpisodes?: number | null;
}) {
  const [removed, setRemoved] = useState<Set<number>>(new Set());
  const router = useRouter();
  const filtered = candidates
    .filter((anime) => !removed.has(anime.id))
    .filter((anime) => media === "all" || anime.mediaType === media)
    .filter((anime) => maxEpisodes == null || anime.numEpisodes == null || anime.numEpisodes <= maxEpisodes);

  function setFilter(name: "media" | "maxEpisodes", value: string) {
    const params = new URLSearchParams(window.location.search);
    if (value === "all" || value === "") params.delete(name); else params.set(name, value);
    router.push(`${window.location.pathname}${params.size ? `?${params}` : ""}`);
  }

  if (!enoughData) {
    return (
      <div className="rounded-xl border border-line p-8 text-center">
        <h1 className="text-2xl font-bold">Recommendations</h1>
        <p className="mt-3 text-muted">Score at least 10 shows on your MAL list to build a taste profile.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-8">
      <div><h1 className="text-3xl font-bold">Recommendations</h1><p className="mt-2 text-muted">Ranked for your anime taste.</p></div>

      <div className="flex flex-wrap gap-3 rounded-xl border border-line p-4">
        <label className="text-sm text-muted">Format
          <select value={media} onChange={(event) => setFilter("media", event.target.value)} className="ml-2 rounded-md border border-line bg-background px-2 py-1.5">
            <option value="all">All</option><option value="tv">TV</option><option value="movie">Movie</option>
          </select>
        </label>
        <label className="text-sm text-muted">Maximum episodes
          <select value={maxEpisodes ?? ""} onChange={(event) => setFilter("maxEpisodes", event.target.value)} className="ml-2 rounded-md border border-line bg-background px-2 py-1.5">
            <option value="">Any length</option><option value="13">13 or fewer</option><option value="26">26 or fewer</option><option value="52">52 or fewer</option>
          </select>
        </label>
      </div>

      <section>
        <h2 className="mb-4 text-xl font-semibold">For you</h2>
        {filtered.length ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filtered.slice(0, 40).map((anime) => <RecommendationCard key={anime.id} username={username} anime={anime as RecommendationCardData} onAdded={(id) => setRemoved((previous) => new Set(previous).add(id))} />)}
          </div>
        ) : <p className="text-muted">No recommendations match these filters.</p>}
      </section>

      <section>
        <h2 className="mb-4 text-xl font-semibold">From your Plan to Watch</h2>
        {planToWatch.length ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {planToWatch.slice(0, 20).map((anime) => <RecommendationCard key={anime.id} username={username} anime={anime as RecommendationCardData} onAdded={() => undefined} />)}
          </div>
        ) : <p className="text-muted">Add shows to your Plan to Watch list to rank them here.</p>}
      </section>
    </div>
  );
}

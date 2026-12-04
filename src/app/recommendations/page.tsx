import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/auth";
import { getEntries } from "@/lib/data";
import { refreshCandidates, getLocalCandidates } from "@/lib/candidates";
import { rankCandidates, rankPlanToWatch, tasteProfile } from "@/lib/recommend";
import { LoadingPanel } from "@/components/ui";
import { RecommendationsView } from "./view";

export default function RecommendationsPage({ searchParams }: PageProps<"/recommendations">) {
  return (
    <Suspense fallback={<LoadingPanel label="Loading recommendations…" />}>
      <Recommendations searchParams={searchParams} />
    </Suspense>
  );
}

async function Recommendations({ searchParams }: { searchParams: Promise<{ media?: string; maxEpisodes?: string }> }) {
  const session = await getCurrentSession();
  if (!session) redirect("/?auth_error=sign_in_required");

  const entries = await getEntries(session.username);
  const scoredCount = entries.filter((entry) => entry.score > 0).length;
  if (scoredCount < 10) {
    return <RecommendationsView username={session.username} candidates={[]} planToWatch={[]} enoughData={false} />;
  }

  await refreshCandidates(entries);
  const local = getLocalCandidates();
  const profile = tasteProfile(entries);
  const candidates = local.map((anime) => ({
    id: anime.id,
    title: anime.title,
    picture: anime.picture,
    mean: anime.mean,
    numEpisodes: anime.numEpisodes,
    mediaType: anime.mediaType,
    genres: anime.genres,
    studios: anime.studios,
  }));
  const ranked = rankCandidates(candidates, profile, new Set(entries.map((entry) => entry.animeId)));
  const planToWatch = rankPlanToWatch(entries, profile);
  const query = await searchParams;

  return (
    <RecommendationsView
      username={session.username}
      candidates={ranked}
      planToWatch={planToWatch}
      enoughData
      media={query.media}
      maxEpisodes={query.maxEpisodes ? Number(query.maxEpisodes) : null}
    />
  );
}

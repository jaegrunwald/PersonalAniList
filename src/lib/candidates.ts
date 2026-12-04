import "server-only";
import { connection } from "next/server";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import type { Entry } from "./types";
import { fetchAnimeRanking, fetchAnimeRecommendations, type MalAnimeResult } from "./mal";

const REFRESH_KEY = "recommendation-candidates";
const ONE_DAY_MS = 24 * 60 * 60 * 1000;

function upsertCandidate(result: MalAnimeResult) {
  const node = result.node;
  const db = getDb();
  const now = new Date();
  db.insert(schema.anime).values({
    id: node.id,
    title: node.title,
    picture: node.main_picture?.medium ?? null,
    mean: node.mean ?? null,
    numEpisodes: node.num_episodes ?? null,
    avgDurationSec: node.average_episode_duration ?? null,
    mediaType: node.media_type ?? null,
    genres: node.genres?.map((genre) => genre.name) ?? [],
    studios: node.studios?.map((studio) => studio.name) ?? [],
    updatedAt: now,
  }).onConflictDoUpdate({ target: schema.anime.id, set: {
    title: node.title,
    picture: node.main_picture?.medium ?? null,
    mean: node.mean ?? null,
    numEpisodes: node.num_episodes ?? null,
    avgDurationSec: node.average_episode_duration ?? null,
    mediaType: node.media_type ?? null,
    genres: node.genres?.map((genre) => genre.name) ?? [],
    studios: node.studios?.map((studio) => studio.name) ?? [],
    updatedAt: now,
  } }).run();
}

export async function refreshCandidates(entries: Entry[]): Promise<void> {
  // Called while rendering /recommendations: reach request time before the Date.now() age check.
  await connection();
  const db = getDb();
  const previous = db.select().from(schema.candidateRefreshes).where(eq(schema.candidateRefreshes.key, REFRESH_KEY)).get();
  if (previous && Date.now() - previous.refreshedAt.getTime() < ONE_DAY_MS) return;

  const ranked = await fetchAnimeRanking("all", 100, 0);
  await new Promise((resolve) => setTimeout(resolve, 500));
  const popular = await fetchAnimeRanking("bypopularity", 100, 0);

  for (const result of [...ranked, ...popular]) upsertCandidate(result);

  const topScored = [...entries].filter((entry) => entry.score > 0).sort((a, b) => b.score - a.score).slice(0, 10);
  for (const entry of topScored) {
    await new Promise((resolve) => setTimeout(resolve, 500));
    const recommendations = await fetchAnimeRecommendations(entry.animeId);
    for (const result of recommendations) upsertCandidate(result);
  }

  const friends = db.select().from(schema.anime).all();
  void friends;
  db.insert(schema.candidateRefreshes).values({ key: REFRESH_KEY, refreshedAt: new Date() }).onConflictDoUpdate({
    target: schema.candidateRefreshes.key,
    set: { refreshedAt: new Date() },
  }).run();
}

export function getLocalCandidates(): typeof schema.anime.$inferSelect[] {
  return getDb().select().from(schema.anime).all();
}

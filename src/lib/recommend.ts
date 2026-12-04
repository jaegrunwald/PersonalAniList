import type { Entry } from "./types";
import { tagBreakdown, type TagStat } from "./stats";

export interface CandidateAnime {
  id: number;
  title: string;
  picture: string | null;
  mean: number | null;
  numEpisodes: number | null;
  mediaType: string | null;
  genres: string[];
  studios: string[];
}

export interface TasteTag { name: string; liking: number; interest: number; score: number }
export interface TasteProfile {
  genres: TasteTag[];
  studios: TasteTag[];
}

function tags(entries: Entry[], key: "genres" | "studios"): TasteTag[] {
  const breakdown: TagStat[] = tagBreakdown(entries, key);
  return breakdown.map((tag) => {
    const interest = Math.log2(1 + tag.count);
    return { name: tag.name, liking: tag.weighted, interest, score: tag.weighted + interest * 0.25 };
  });
}

export function tasteProfile(entries: Entry[]): TasteProfile {
  return { genres: tags(entries, "genres"), studios: tags(entries, "studios") };
}

export interface RankedCandidate extends CandidateAnime { rankScore: number; reason: string }

export function scoreCandidate(anime: CandidateAnime, profile: TasteProfile) {
  const genreMatches = profile.genres
    .filter((tag) => anime.genres.includes(tag.name))
    .sort((a, b) => b.score - a.score);
  const studioMatches = profile.studios
    .filter((tag) => anime.studios.includes(tag.name))
    .sort((a, b) => b.score - a.score);

  const genreScore = genreMatches.slice(0, 3).reduce((sum, tag) => sum + tag.score, 0);
  const studioScore = studioMatches.slice(0, 2).reduce((sum, tag) => sum + tag.score, 0);
  const meanScore = (anime.mean ?? 0) * 0.08;
  const rankScore = genreScore + studioScore * 1.25 + meanScore;

  const parts = [...genreMatches.slice(0, 2).map((tag) => tag.name), ...studioMatches.slice(0, 1).map((tag) => tag.name)]
    .filter((name, index, all) => all.indexOf(name) === index);
  const reason = parts.length ? `Because you rate ${parts.join(" and ")} highly` : "Based on your MAL taste profile";
  return { rankScore, reason };
}

export function rankCandidates(candidates: CandidateAnime[], profile: TasteProfile, listIds: Set<number>): RankedCandidate[] {
  return candidates
    .filter((candidate) => !listIds.has(candidate.id))
    .map((candidate) => ({ ...candidate, ...scoreCandidate(candidate, profile) }))
    .sort((a, b) => b.rankScore - a.rankScore || (b.mean ?? 0) - (a.mean ?? 0));
}

export function rankPlanToWatch(entries: Entry[], profile: TasteProfile): RankedCandidate[] {
  return rankCandidates(entries.filter((entry) => entry.status === "plan_to_watch").map((entry) => ({
    id: entry.animeId,
    title: entry.title,
    picture: entry.picture,
    mean: entry.mean,
    numEpisodes: entry.numEpisodes,
    mediaType: entry.mediaType,
    genres: entry.genres,
    studios: entry.studios,
  })), profile, new Set());
}

export type ListStatus = "watching" | "completed" | "on_hold" | "dropped" | "plan_to_watch";

/** One show on one person's list, joined with its metadata. All stats work on arrays of these. */
export interface Entry {
  animeId: number;
  title: string;
  picture: string | null;
  mean: number | null;
  genres: string[];
  studios: string[];
  numEpisodes: number | null;
  avgDurationSec: number | null;
  mediaType: string | null;
  status: ListStatus;
  score: number; // 0 = unscored
  episodesWatched: number;
  finishDate: string | null;
  updatedAt?: Date;
}

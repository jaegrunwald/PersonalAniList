import "server-only";
import { connection } from "next/server";
import { eq, asc } from "drizzle-orm";
import { getDb, schema } from "@/db";
import type { Entry, ListStatus } from "./types";

// better-sqlite3 is synchronous, so each read calls connection() first to make sure
// it runs per request instead of being baked into the prerendered page.

export async function getUsers() {
  await connection();
  return getDb().select().from(schema.users).orderBy(asc(schema.users.username)).all();
}

export async function getUser(username: string) {
  await connection();
  return getDb()
    .select()
    .from(schema.users)
    .where(eq(schema.users.username, username.toLowerCase()))
    .get();
}

export async function getEntries(username: string): Promise<Entry[]> {
  await connection();
  const rows = getDb()
    .select()
    .from(schema.listEntries)
    .innerJoin(schema.anime, eq(schema.listEntries.animeId, schema.anime.id))
    .where(eq(schema.listEntries.username, username.toLowerCase()))
    .all();

  return rows.map(({ list_entries: e, anime: a }) => ({
    animeId: a.id,
    title: a.title,
    picture: a.picture,
    mean: a.mean,
    genres: a.genres,
    studios: a.studios,
    numEpisodes: a.numEpisodes,
    avgDurationSec: a.avgDurationSec,
    mediaType: a.mediaType,
    status: e.status as ListStatus,
    score: e.score,
    episodesWatched: e.episodesWatched,
    finishDate: e.finishDate,
    updatedAt: e.updatedAt,
  }));
}

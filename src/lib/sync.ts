import "server-only";
import { eq, sql } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { fetchAnimeList } from "./mal";

/** Minimum time between refreshes of the same user, to stay well under MAL's rate limits. */
export const SYNC_COOLDOWN_MS = 10 * 60 * 1000;

export function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isValidUsername(name: string): boolean {
  // MAL usernames: 2-16 chars, letters, digits, underscores, hyphens.
  return /^[a-z0-9_-]{2,16}$/i.test(name);
}

/** Optional allowlist (ALLOWED_USERS=alice,bob) so randoms can't add themselves to a hosted app. */
export function isAllowedUser(username: string): boolean {
  const list = process.env.ALLOWED_USERS?.split(",").map(normalizeUsername).filter(Boolean);
  return !list || list.length === 0 || list.includes(normalizeUsername(username));
}

/**
 * Downloads a user's list from MAL and replaces their cached entries.
 * Anime metadata is upserted, so it is shared between friends.
 */
export async function syncUser(rawUsername: string, displayName?: string) {
  const username = normalizeUsername(rawUsername);
  const items = await fetchAnimeList(username);
  const db = getDb();
  const now = new Date();

  db.transaction((tx) => {
    tx.insert(schema.users)
      .values({ username, displayName: displayName ?? rawUsername.trim(), lastSyncedAt: now })
      .onConflictDoUpdate({ target: schema.users.username, set: { lastSyncedAt: now } })
      .run();

    for (const { node } of items) {
      const row = {
        id: node.id,
        title: node.title,
        picture: node.main_picture?.medium ?? null,
        mean: node.mean ?? null,
        numEpisodes: node.num_episodes ?? null,
        avgDurationSec: node.average_episode_duration ?? null,
        mediaType: node.media_type ?? null,
        genres: node.genres?.map((g) => g.name) ?? [],
        studios: node.studios?.map((s) => s.name) ?? [],
        updatedAt: now,
      };
      tx.insert(schema.anime)
        .values(row)
        .onConflictDoUpdate({
          target: schema.anime.id,
          set: {
            title: sql`excluded.title`,
            picture: sql`excluded.picture`,
            mean: sql`excluded.mean`,
            numEpisodes: sql`excluded.num_episodes`,
            avgDurationSec: sql`excluded.avg_duration_sec`,
            mediaType: sql`excluded.media_type`,
            genres: sql`excluded.genres`,
            studios: sql`excluded.studios`,
            updatedAt: sql`excluded.updated_at`,
          },
        })
        .run();
    }

    // Replace the whole list so shows removed on MAL disappear here too.
    tx.delete(schema.listEntries).where(eq(schema.listEntries.username, username)).run();
    for (const { node, list_status: ls } of items) {
      tx.insert(schema.listEntries)
        .values({
          username,
          animeId: node.id,
          status: ls.status,
          score: ls.score ?? 0,
          episodesWatched: ls.num_episodes_watched ?? 0,
          startDate: ls.start_date ?? null,
          finishDate: ls.finish_date ?? null,
        })
        .run();
    }
  });

  return { username, count: items.length };
}

/** Refreshes everyone whose data is older than `maxAgeMs`. Used by the scheduled refresh. */
export async function syncStaleUsers(maxAgeMs: number) {
  const db = getDb();
  const all = db.select().from(schema.users).all();
  const cutoff = Date.now() - maxAgeMs;
  for (const u of all) {
    if (u.lastSyncedAt && u.lastSyncedAt.getTime() > cutoff) continue;
    try {
      await syncUser(u.username, u.displayName);
    } catch (err) {
      console.error(`[sync] failed for ${u.username}:`, err);
    }
    await new Promise((r) => setTimeout(r, 2000)); // spread requests out
  }
}

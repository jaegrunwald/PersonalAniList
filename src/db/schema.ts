import { sqliteTable, text, integer, real, primaryKey } from "drizzle-orm/sqlite-core";

/** People whose lists the app tracks. Usernames are stored lowercase. */
export const users = sqliteTable("users", {
  username: text("username").primaryKey(),
  displayName: text("display_name").notNull(),
  lastSyncedAt: integer("last_synced_at", { mode: "timestamp" }),
});

/** Shared anime metadata, cached once per show no matter how many people watched it. */
export const anime = sqliteTable("anime", {
  id: integer("id").primaryKey(),
  title: text("title").notNull(),
  picture: text("picture"),
  mean: real("mean"),
  numEpisodes: integer("num_episodes"), // 0 or null = unknown / still airing
  avgDurationSec: integer("avg_duration_sec"),
  mediaType: text("media_type"),
  genres: text("genres", { mode: "json" }).$type<string[]>().notNull().default([]),
  studios: text("studios", { mode: "json" }).$type<string[]>().notNull().default([]),
  updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
});

/** One row per user per show on their list. */
export const listEntries = sqliteTable(
  "list_entries",
  {
    username: text("username")
      .notNull()
      .references(() => users.username, { onDelete: "cascade" }),
    animeId: integer("anime_id")
      .notNull()
      .references(() => anime.id),
    status: text("status").notNull(), // watching | completed | on_hold | dropped | plan_to_watch
    score: integer("score").notNull().default(0), // 0 = unscored on MAL
    episodesWatched: integer("episodes_watched").notNull().default(0),
    startDate: text("start_date"), // MAL dates can be partial: "2024", "2024-03", "2024-03-02"
    finishDate: text("finish_date"),
    updatedAt: integer("updated_at", { mode: "timestamp" }).notNull().default(new Date(0)),
  },
  (t) => [primaryKey({ columns: [t.username, t.animeId] })],
);

export const sessions = sqliteTable("sessions", {
  id: text("id").primaryKey(),
  username: text("username")
    .notNull()
    .references(() => users.username, { onDelete: "cascade" }),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  expiresAt: integer("expires_at", { mode: "timestamp" }).notNull(),
});

export const oauthTokens = sqliteTable("oauth_tokens", {
  username: text("username")
    .primaryKey()
    .references(() => users.username, { onDelete: "cascade" }),
  encryptedAccessToken: text("encrypted_access_token").notNull(),
  encryptedRefreshToken: text("encrypted_refresh_token").notNull(),
  accessTokenExpiresAt: integer("access_token_expires_at", { mode: "timestamp" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
});

export const candidateRefreshes = sqliteTable("candidate_refreshes", {
  key: text("key").primaryKey(),
  refreshedAt: integer("refreshed_at", { mode: "timestamp" }).notNull(),
});

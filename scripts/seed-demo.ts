/**
 * Fills the database with three fake users so you can try the UI without a MAL Client ID.
 * Run: npm run seed:demo   (then open /u/demo_alice)
 */
import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { eq } from "drizzle-orm";
import * as schema from "../src/db/schema";

const file = process.env.DATABASE_PATH ?? path.join(process.cwd(), "data", "mal.db");
fs.mkdirSync(path.dirname(file), { recursive: true });
const db = drizzle(new Database(file), { schema });
migrate(db, { migrationsFolder: path.join(process.cwd(), "drizzle") });

const GENRES = ["Action", "Comedy", "Drama", "Romance", "Sci-Fi", "Slice of Life", "Fantasy", "Mystery", "Sports", "Horror"];
const STUDIOS = ["Bones", "Madhouse", "Kyoto Animation", "MAPPA", "Wit Studio", "Trigger", "Sunrise", "Shaft"];

// Deterministic pseudo-random numbers so the demo looks the same every time.
let seed = 42;
const rand = () => ((seed = (seed * 1664525 + 1013904223) % 2 ** 32) / 2 ** 32);
const pick = <T,>(xs: T[]) => xs[Math.floor(rand() * xs.length)];

const now = new Date();
const shows = Array.from({ length: 120 }, (_, i) => {
  const movie = rand() < 0.1;
  const eps = movie ? 1 : pick([12, 12, 13, 24, 25, 26, 50, 64]);
  return {
    id: 900000 + i,
    title: `Demo Show ${i + 1}`,
    picture: null,
    mean: Math.round((6 + rand() * 3) * 100) / 100,
    numEpisodes: eps,
    avgDurationSec: movie ? 6000 : 1440,
    mediaType: movie ? "movie" : "tv",
    genres: [...new Set([pick(GENRES), pick(GENRES)])],
    studios: [pick(STUDIOS)],
    updatedAt: now,
  };
});
for (const s of shows) db.insert(schema.anime).values(s).onConflictDoNothing().run();

// Each fake user has genre biases so their stats and comparisons differ.
const people: [string, Record<string, number>][] = [
  ["demo_alice", { Action: 1.5, "Sci-Fi": 1, Romance: -1.5 }],
  ["demo_bob", { Action: 1, Romance: 1.5, Horror: -2 }],
  ["demo_cara", { "Slice of Life": 2, Action: -1.5, Mystery: 1 }],
];

for (const [username, bias] of people) {
  db.insert(schema.users).values({ username, displayName: username, lastSyncedAt: now }).onConflictDoUpdate({ target: schema.users.username, set: { lastSyncedAt: now } }).run();
  db.delete(schema.listEntries).where(eq(schema.listEntries.username, username)).run();
  for (const s of shows) {
    if (rand() < 0.35) continue; // not on this person's list
    const b = s.genres.reduce((sum, g) => sum + (bias[g] ?? 0), 0);
    const status = rand() < 0.1 ? "plan_to_watch" : b < -1 && rand() < 0.6 ? "dropped" : rand() < 0.08 ? "watching" : "completed";
    const watched = status === "completed" ? s.numEpisodes : status === "plan_to_watch" ? 0 : Math.ceil(s.numEpisodes * rand() * 0.5);
    const score = status === "plan_to_watch" || rand() < 0.1 ? 0 : Math.max(1, Math.min(10, Math.round(s.mean + b + (rand() - 0.5) * 3)));
    const month = String(1 + Math.floor(rand() * 12)).padStart(2, "0");
    const finishDate = status === "completed" && rand() < 0.85 ? `${pick(["2023", "2024", "2025"])}-${month}-15` : null;
    db.insert(schema.listEntries).values({ username, animeId: s.id, status, score, episodesWatched: watched, startDate: null, finishDate }).run();
  }
}

console.log(`Seeded ${people.length} demo users into ${file}`);

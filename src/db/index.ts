import "server-only";
import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { drizzle, type BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import * as schema from "./schema";

type Db = BetterSQLite3Database<typeof schema>;

// Reuse one connection across hot reloads in dev.
const globalForDb = globalThis as unknown as { __malDb?: Db };

/** Opens the database lazily (so `next build` never touches it) and applies migrations once. */
export function getDb(): Db {
  if (globalForDb.__malDb) return globalForDb.__malDb;

  const file = process.env.DATABASE_PATH ?? path.join(process.cwd(), "data", "mal.db");
  fs.mkdirSync(path.dirname(file), { recursive: true });

  const sqlite = new Database(file);
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");

  const db = drizzle(sqlite, { schema });
  migrate(db, { migrationsFolder: path.join(process.cwd(), "drizzle") });

  globalForDb.__malDb = db;
  return db;
}

export { schema };

import "server-only";
import { createClient, type Client } from "@libsql/client";

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS sessions (
     token_hash TEXT PRIMARY KEY, admin_id TEXT NOT NULL, expires_at INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS login_failures (key TEXT NOT NULL, at INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS login_failures_key ON login_failures (key, at)`,
  `CREATE TABLE IF NOT EXISTS athletes (
     id TEXT PRIMARY KEY, name TEXT NOT NULL UNIQUE COLLATE NOCASE,
     in_short INTEGER NOT NULL DEFAULT 1, in_main INTEGER NOT NULL DEFAULT 1)`,
  `CREATE TABLE IF NOT EXISTS activities (
     id TEXT PRIMARY KEY, athlete_id TEXT NOT NULL,
     sport TEXT NOT NULL CHECK (sport IN ('run','swim','ride','football')),
     date TEXT NOT NULL, seconds INTEGER NOT NULL CHECK (seconds BETWEEN 1 AND 86400),
     link TEXT, created_by TEXT NOT NULL, created_at INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS weekly_winners (week_start TEXT PRIMARY KEY, athlete_id TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)`,
  // Percentages set by an admin; a challenge without a row uses the defaults in challenges.ts.
  `CREATE TABLE IF NOT EXISTS prize_split (
     board TEXT PRIMARY KEY CHECK (board IN ('short','main')),
     first INTEGER NOT NULL, second INTEGER NOT NULL, third INTEGER NOT NULL, weekly INTEGER NOT NULL,
     CHECK (first + second + third + weekly = 100))`,
  // Kept apart from athletes so ordinary queries never load image data.
  `CREATE TABLE IF NOT EXISTS photos (id TEXT PRIMARY KEY, athlete_id TEXT NOT NULL UNIQUE, data BLOB NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS activities_date ON activities (date, athlete_id)`,
];

async function open(): Promise<Client> {
  const url = process.env.DATABASE_URL || process.env.TURSO_DATABASE_URL || "file:./data/rrc.db";
  if (process.env.VERCEL && url.startsWith("file:")) {
    throw new Error("DATABASE_URL must point to a hosted libSQL/Turso database on Vercel.");
  }
  const client = createClient({ url, authToken: process.env.DATABASE_AUTH_TOKEN || process.env.TURSO_AUTH_TOKEN });
  await client.batch(SCHEMA, "write");
  for (const col of ["paid_short", "paid_main"]) {
    const { rows } = await client.execute("SELECT name FROM pragma_table_info('athletes')");
    if (rows.some((r) => r.name === col)) continue;
    await client.execute(`ALTER TABLE athletes ADD COLUMN ${col} INTEGER NOT NULL DEFAULT 0`).catch((e) => {
      // Another instance may have added it at the same moment.
      if (!String(e).includes("duplicate column")) throw e;
    });
  }
  return client;
}

const g = globalThis as unknown as { __rrcDb?: Promise<Client> };
export function db(): Promise<Client> {
  // On failure, forget the promise so the next request can retry.
  return (g.__rrcDb ??= open().catch((e) => {
    g.__rrcDb = undefined;
    throw e;
  }));
}

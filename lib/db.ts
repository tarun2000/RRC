import "server-only";
import { createClient, type Client } from "@libsql/client";

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS admins (
     id TEXT PRIMARY KEY, username TEXT NOT NULL UNIQUE COLLATE NOCASE,
     password TEXT NOT NULL, created_at INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS sessions (
     token_hash TEXT PRIMARY KEY, admin_id TEXT NOT NULL, expires_at INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS invites (
     code TEXT PRIMARY KEY, created_by TEXT NOT NULL, expires_at INTEGER NOT NULL, used_by TEXT)`,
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
  // Athletes who signed in with Google. athlete_id is set once an admin approves them.
  `CREATE TABLE IF NOT EXISTS members (
     id TEXT PRIMARY KEY, google_sub TEXT NOT NULL UNIQUE, email TEXT NOT NULL, name TEXT NOT NULL,
     want_short INTEGER NOT NULL DEFAULT 0, want_main INTEGER NOT NULL DEFAULT 0,
     requested_at INTEGER, athlete_id TEXT UNIQUE)`,
  `CREATE INDEX IF NOT EXISTS activities_date ON activities (date, athlete_id)`,
];

async function open(): Promise<Client> {
  const url = process.env.DATABASE_URL || process.env.TURSO_DATABASE_URL || "file:./data/rrc.db";
  if (process.env.VERCEL && url.startsWith("file:")) {
    throw new Error("DATABASE_URL must point to a hosted libSQL/Turso database on Vercel.");
  }
  const client = createClient({ url, authToken: process.env.DATABASE_AUTH_TOKEN || process.env.TURSO_AUTH_TOKEN });
  await client.batch(SCHEMA, "write");
  const cols = await client.execute("SELECT name FROM pragma_table_info('admins')");
  if (!cols.rows.some((r) => r.name === "google_sub")) {
    await client.execute("ALTER TABLE admins ADD COLUMN google_sub TEXT").catch((e) => {
      // Another instance may have added it at the same moment.
      if (!String(e).includes("duplicate column")) throw e;
    });
  }
  await client.execute("CREATE UNIQUE INDEX IF NOT EXISTS admins_google ON admins (google_sub)");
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

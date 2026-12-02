import "server-only";
import { headers } from "next/headers";
import { db } from "./db";
const WINDOW = 15 * 60_000;
const MAX_FAILURES = 8;
export async function throttleKey(scope: string) {
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0].trim() || "local";
  return `${scope}:${ip}`;
}
export async function isThrottled(key: string) {
  const { rows } = await (await db()).execute({
    sql: "SELECT COUNT(*) AS n FROM login_failures WHERE key = ? AND at > ?", args: [key, Date.now() - WINDOW],
  });
  return Number(rows[0].n) >= MAX_FAILURES;
}
export async function recordFailure(key: string) {
  await (await db()).batch([
    { sql: "DELETE FROM login_failures WHERE at < ?", args: [Date.now() - WINDOW] },
    { sql: "INSERT INTO login_failures VALUES (?, ?)", args: [key, Date.now()] },
  ], "write");
}

import "server-only";
import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "./db";

const scryptAsync = promisify(scrypt) as (p: string, s: Buffer, n: number) => Promise<Buffer>;
const COOKIE = "rrc_session";
const SESSION_DAYS = 30;
const sha = (s: string) => createHash("sha256").update(s).digest("hex");

export async function hashPassword(pw: string) {
  const salt = randomBytes(16);
  return `${salt.toString("hex")}:${(await scryptAsync(pw, salt, 64)).toString("hex")}`;
}
export async function verifyPassword(pw: string, stored: string) {
  const [salt, hash] = stored.split(":");
  return timingSafeEqual(await scryptAsync(pw, Buffer.from(salt, "hex"), 64), Buffer.from(hash, "hex"));
}
export function sameSecret(a: string, b: string) {
  return timingSafeEqual(Buffer.from(sha(a)), Buffer.from(sha(b)));
}

export async function startSession(adminId: string) {
  const token = randomBytes(32).toString("base64url");
  const expires = Date.now() + SESSION_DAYS * 86_400_000;
  await (await db()).batch([
    { sql: "DELETE FROM sessions WHERE expires_at < ?", args: [Date.now()] },
    { sql: "INSERT INTO sessions VALUES (?, ?, ?)", args: [sha(token), adminId, expires] },
  ], "write");
  (await cookies()).set(COOKIE, token, {
    httpOnly: true, sameSite: "lax", path: "/", expires: new Date(expires),
    secure: process.env.NODE_ENV === "production",
  });
}

export async function endSession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await (await db()).execute({ sql: "DELETE FROM sessions WHERE token_hash = ?", args: [sha(token)] });
  jar.delete(COOKIE);
}

export async function currentAdmin() {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const { rows } = await (await db()).execute({
    sql: `SELECT a.id, a.username FROM sessions s JOIN admins a ON a.id = s.admin_id
          WHERE s.token_hash = ? AND s.expires_at > ?`,
    args: [sha(token), Date.now()],
  });
  return rows[0] ? { id: String(rows[0].id), username: String(rows[0].username) } : null;
}

/** Call at the top of every admin page and every admin action. */
export async function requireAdmin() {
  const admin = await currentAdmin();
  if (!admin) redirect("/admin/login");
  return admin;
}

export async function hasAdmins() {
  return (await (await db()).execute("SELECT 1 FROM admins LIMIT 1")).rows.length > 0;
}

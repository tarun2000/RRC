import "server-only";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "./db";

const COOKIE = "rrc_session";
const SESSION_DAYS = 30;
const sha = (s: string) => createHash("sha256").update(s).digest();

/** The one login all admins share. Null until both values are set. */
function credentials() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  return email && password ? { email, password } : null;
}
export const loginConfigured = () => credentials() !== null;

export function checkLogin(email: string, password: string) {
  const c = credentials();
  if (!c) return false;
  const emailOk = timingSafeEqual(sha(email.trim().toLowerCase()), sha(c.email));
  const passwordOk = timingSafeEqual(sha(password), sha(c.password));
  return emailOk && passwordOk;
}

/** Mixing in the credentials means changing either one logs every admin out. */
function sessionKey(token: string) {
  const c = credentials();
  return c && sha(JSON.stringify([token, c.email, c.password])).toString("hex");
}

export async function startSession() {
  const token = randomBytes(32).toString("base64url");
  const expires = Date.now() + SESSION_DAYS * 86_400_000;
  await (await db()).batch([
    { sql: "DELETE FROM sessions WHERE expires_at < ?", args: [Date.now()] },
    { sql: "INSERT INTO sessions VALUES (?, ?, ?)", args: [sessionKey(token), "admin", expires] },
  ], "write");
  (await cookies()).set(COOKIE, token, {
    httpOnly: true, sameSite: "lax", path: "/", expires: new Date(expires),
    secure: process.env.NODE_ENV === "production",
  });
}

export async function endSession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await (await db()).execute({ sql: "DELETE FROM sessions WHERE token_hash = ?", args: [sessionKey(token)] });
  jar.delete(COOKIE);
}

export async function isAdmin() {
  const token = (await cookies()).get(COOKIE)?.value;
  const key = token && sessionKey(token);
  if (!key) return false;
  const { rows } = await (await db()).execute({
    sql: "SELECT 1 FROM sessions WHERE token_hash = ? AND expires_at > ?", args: [key, Date.now()],
  });
  return rows.length > 0;
}

/** Call at the top of every admin page and every admin action. */
export async function requireAdmin() {
  if (!(await isAdmin())) redirect("/admin/login");
}

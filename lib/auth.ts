import "server-only";
import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from "node:crypto";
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
  if (!salt || !hash) return false; // Google-only account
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

/** Spends a setup or invite code and returns the new admin's id, or null if the code isn't valid. */
export async function createAdmin(o: { username: string; password: string; googleSub: string | null; code: string }) {
  const setup = process.env.ADMIN_SETUP_CODE;
  const isSetup = !!setup && sameSecret(o.code, setup);
  const id = randomUUID();
  // The guard lives inside the INSERT so a code can't be spent twice by simultaneous requests.
  const [inserted] = await (await db()).batch([
    {
      sql: `INSERT INTO admins (id, username, password, created_at, google_sub) SELECT ?, ?, ?, ?, ? WHERE
              (? = 1 AND NOT EXISTS (SELECT 1 FROM admins))
              OR EXISTS (SELECT 1 FROM invites WHERE code = ? AND used_by IS NULL AND expires_at > ?)`,
      args: [id, o.username, o.password, Date.now(), o.googleSub, isSetup ? 1 : 0, o.code, Date.now()],
    },
    {
      sql: "UPDATE invites SET used_by = ? WHERE code = ? AND used_by IS NULL AND EXISTS (SELECT 1 FROM admins WHERE id = ?)",
      args: [id, o.code, id],
    },
  ], "write");
  return inserted.rowsAffected ? id : null;
}

export type Member = {
  id: string; name: string; requested: boolean; athleteId: string | null;
};
/** The signed-in athlete. An admin who also joined as an athlete with the same Google account counts too. */
export async function currentMember(): Promise<Member | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const { rows } = await (await db()).execute({
    sql: `SELECT m.* FROM sessions s LEFT JOIN admins a ON a.id = s.admin_id
          JOIN members m ON m.id = s.admin_id OR m.google_sub = a.google_sub
          WHERE s.token_hash = ? AND s.expires_at > ?`,
    args: [sha(token), Date.now()],
  });
  const r = rows[0];
  return r ? {
    id: String(r.id), name: String(r.name), requested: r.requested_at !== null,
    athleteId: r.athlete_id ? String(r.athlete_id) : null,
  } : null;
}

/** Makes sure a signed-in admin with Google linked can also join as an athlete. */
export async function ensureMemberForAdmin(adminId: string, username: string) {
  await (await db()).execute({
    sql: `INSERT INTO members (id, google_sub, email, name)
          SELECT ?, google_sub, '', ? FROM admins WHERE id = ? AND google_sub IS NOT NULL
          ON CONFLICT (google_sub) DO NOTHING`,
    args: [randomUUID(), username, adminId],
  });
}

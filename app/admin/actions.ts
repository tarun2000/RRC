"use server";
import { randomBytes, randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { endSession, hashPassword, requireAdmin, sameSecret, startSession, verifyPassword } from "@/lib/auth";
import { SEASON_END, SEASON_START, SPORTS, fmtDate, fmtDuration, isDate, todayIST, type Sport } from "@/lib/challenges";

export type FormState = { error?: string; ok?: string; duplicate?: boolean; at?: number } | null;
const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const refresh = () => revalidatePath("/", "layout");

const WINDOW = 15 * 60_000;
const MAX_FAILURES = 8;
async function throttleKey(scope: string) {
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0].trim() || "local";
  return `${scope}:${ip}`;
}
async function isThrottled(key: string) {
  const { rows } = await (await db()).execute({
    sql: "SELECT COUNT(*) AS n FROM login_failures WHERE key = ? AND at > ?", args: [key, Date.now() - WINDOW],
  });
  return Number(rows[0].n) >= MAX_FAILURES;
}
async function recordFailure(key: string) {
  await (await db()).batch([
    { sql: "DELETE FROM login_failures WHERE at < ?", args: [Date.now() - WINDOW] },
    { sql: "INSERT INTO login_failures VALUES (?, ?)", args: [key, Date.now()] },
  ], "write");
}

export async function login(_: FormState, f: FormData): Promise<FormState> {
  const username = str(f, "username").slice(0, 100);
  const key = await throttleKey(`login:${username.toLowerCase()}`);
  if (await isThrottled(key)) return { error: "Too many attempts. Wait 15 minutes and try again." };
  const { rows } = await (await db()).execute({ sql: "SELECT id, password FROM admins WHERE username = ?", args: [username] });
  const ok = rows[0] && (await verifyPassword(String(f.get("password") ?? ""), String(rows[0].password)));
  if (!ok) {
    await recordFailure(key);
    return { error: "That username and password don't match." };
  }
  await startSession(String(rows[0].id));
  redirect("/admin");
}

export async function signup(_: FormState, f: FormData): Promise<FormState> {
  const code = str(f, "code");
  const username = str(f, "username");
  const password = String(f.get("password") ?? "");
  if (!/^[A-Za-z0-9_.-]{3,24}$/.test(username)) return { error: "Username needs 3–24 letters, numbers, dots or dashes." };
  if (password.length < 10 || password.length > 200) return { error: "Use a password with at least 10 characters." };
  const key = await throttleKey("signup");
  if (await isThrottled(key)) return { error: "Too many attempts. Wait 15 minutes and try again." };

  const c = await db();
  const setup = process.env.ADMIN_SETUP_CODE;
  const isSetup = !!setup && sameSecret(code, setup);
  const id = randomUUID();
  const hash = await hashPassword(password);
  try {
    // The guard lives inside the INSERT so a code can't be spent twice by simultaneous requests.
    const [inserted] = await c.batch([
      {
        sql: `INSERT INTO admins (id, username, password, created_at) SELECT ?, ?, ?, ? WHERE
                (? = 1 AND NOT EXISTS (SELECT 1 FROM admins))
                OR EXISTS (SELECT 1 FROM invites WHERE code = ? AND used_by IS NULL AND expires_at > ?)`,
        args: [id, username, hash, Date.now(), isSetup ? 1 : 0, code, Date.now()],
      },
      {
        sql: "UPDATE invites SET used_by = ? WHERE code = ? AND used_by IS NULL AND EXISTS (SELECT 1 FROM admins WHERE id = ?)",
        args: [id, code, id],
      },
    ], "write");
    if (!inserted.rowsAffected) {
      await recordFailure(key);
      return { error: "That invite code is wrong, used or expired. Ask an admin for a new one." };
    }
  } catch (e) {
    if (String(e).includes("UNIQUE")) return { error: "That username is taken." };
    throw e;
  }
  await startSession(id);
  redirect("/admin");
}

export async function logout() {
  await endSession();
  redirect("/");
}

export async function saveActivity(_: FormState, f: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const id = str(f, "id");
  const athleteId = str(f, "athlete");
  const sport = str(f, "sport") as Sport;
  const date = str(f, "date");
  const link = str(f, "link") || null;
  const part = (k: string) => (str(f, k) === "" ? 0 : /^\d{1,2}$/.test(str(f, k)) ? Number(str(f, k)) : NaN);
  const [h, m, s] = [part("h"), part("m"), part("s")];
  const seconds = h * 3600 + m * 60 + s;

  if (!SPORTS.includes(sport)) return { error: "Pick a sport. Walking still isn't one." };
  if (!isDate(date) || date < SEASON_START || date > SEASON_END)
    return { error: `Date must be between ${fmtDate(SEASON_START)} and ${fmtDate(SEASON_END)}.` };
  if (date > todayIST()) return { error: "That date is in the future." };
  if (!Number.isFinite(seconds) || m > 59 || s > 59) return { error: "Minutes and seconds go up to 59." };
  if (seconds < 60 || seconds > 86400) return { error: "Duration must be between 1 minute and 24 hours." };
  if (link && !/^https:\/\/([a-z0-9-]+\.)*strava\.(com|app\.link)(\/|$)/i.test(link))
    return { error: "The link should be a Strava link, starting with https://." };

  const c = await db();
  const who = (await c.execute({ sql: "SELECT name FROM athletes WHERE id = ?", args: [athleteId] })).rows[0];
  if (!who) return { error: "Pick an athlete." };
  if (f.get("confirm") !== "1") {
    const dup = await c.execute({
      sql: `SELECT 1 FROM activities WHERE id <> ? AND athlete_id = ? AND
              ((date = ? AND sport = ? AND seconds = ?) OR (? IS NOT NULL AND link = ?)) LIMIT 1`,
      args: [id, athleteId, date, sport, seconds, link, link],
    });
    if (dup.rows.length)
      return { duplicate: true, error: `${who.name} already has a matching activity. Save it only if this is a second one.` };
  }
  if (id) {
    const r = await c.execute({
      sql: "UPDATE activities SET athlete_id=?, sport=?, date=?, seconds=?, link=? WHERE id=?",
      args: [athleteId, sport, date, seconds, link, id],
    });
    if (!r.rowsAffected) return { error: "That activity no longer exists." };
    refresh();
    redirect("/admin");
  }
  await c.execute({
    sql: "INSERT INTO activities VALUES (?,?,?,?,?,?,?,?)",
    args: [randomUUID(), athleteId, sport, date, seconds, link, admin.id, Date.now()],
  });
  refresh();
  return { ok: `Added ${fmtDuration(seconds)} for ${who.name}.`, at: Date.now() };
}

export async function deleteActivity(f: FormData) {
  await requireAdmin();
  await (await db()).execute({ sql: "DELETE FROM activities WHERE id = ?", args: [str(f, "id")] });
  refresh();
  redirect("/admin");
}

export async function saveAthlete(_: FormState, f: FormData): Promise<FormState> {
  await requireAdmin();
  const id = str(f, "id");
  const name = str(f, "name");
  if (!name || name.length > 40) return { error: "Name needs 1–40 characters." };
  const flags = [f.get("short") ? 1 : 0, f.get("main") ? 1 : 0];
  const c = await db();
  try {
    if (id) await c.execute({ sql: "UPDATE athletes SET name=?, in_short=?, in_main=? WHERE id=?", args: [name, ...flags, id] });
    else await c.execute({ sql: "INSERT INTO athletes VALUES (?,?,?,?)", args: [randomUUID(), name, ...flags] });
  } catch (e) {
    if (String(e).includes("UNIQUE")) return { error: `There's already an athlete called ${name}.` };
    throw e;
  }
  refresh();
  return { ok: id ? "Saved." : `${name} is in.`, at: Date.now() };
}

export async function deleteAthlete(f: FormData) {
  await requireAdmin();
  // Anyone with logged time stays, so totals can't vanish by accident.
  await (await db()).execute({
    sql: "DELETE FROM athletes WHERE id = ? AND NOT EXISTS (SELECT 1 FROM activities WHERE athlete_id = athletes.id)",
    args: [str(f, "id")],
  });
  refresh();
}

export async function createInvite() {
  const admin = await requireAdmin();
  await (await db()).execute({
    sql: "INSERT INTO invites VALUES (?, ?, ?, NULL)",
    args: [randomBytes(12).toString("base64url"), admin.id, Date.now() + 7 * 86_400_000],
  });
  revalidatePath("/admin/team");
}
export async function revokeInvite(f: FormData) {
  await requireAdmin();
  await (await db()).execute({ sql: "DELETE FROM invites WHERE code = ? AND used_by IS NULL", args: [str(f, "code")] });
  revalidatePath("/admin/team");
}
export async function removeAdmin(f: FormData) {
  const admin = await requireAdmin();
  const id = str(f, "id");
  if (id === admin.id) return;
  await (await db()).batch([
    { sql: "DELETE FROM sessions WHERE admin_id = ?", args: [id] },
    { sql: "DELETE FROM invites WHERE created_by = ? AND used_by IS NULL", args: [id] },
    { sql: "DELETE FROM admins WHERE id = ?", args: [id] },
  ], "write");
  revalidatePath("/admin/team");
}

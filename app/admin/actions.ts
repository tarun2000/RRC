"use server";
import { randomBytes, randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { createAdmin, currentMember, endSession, hashPassword, requireAdmin, startSession, verifyPassword } from "@/lib/auth";
import { beginGoogle, googleEnabled, type Intent } from "@/lib/google";
import { isThrottled, recordFailure, throttleKey } from "@/lib/throttle";
import { SEASON_END, SEASON_START, SPORTS, fmtDate, fmtDuration, isDate, todayIST, type Sport } from "@/lib/challenges";

export type FormState = { error?: string; ok?: string; duplicate?: boolean; at?: number } | null;
const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const refresh = () => revalidatePath("/", "layout");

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

  let id: string | null;
  try {
    id = await createAdmin({ username, password: await hashPassword(password), googleSub: null, code });
  } catch (e) {
    if (String(e).includes("UNIQUE")) return { error: "That username is taken." };
    throw e;
  }
  if (!id) {
    await recordFailure(key);
    return { error: "That invite code is wrong, used or expired. Ask an admin for a new one." };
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
  const id = str(f, "id");
  await (await db()).batch([
    {
      sql: "DELETE FROM athletes WHERE id = ? AND NOT EXISTS (SELECT 1 FROM activities WHERE athlete_id = athletes.id)",
      args: [id],
    },
    {
      sql: "UPDATE members SET athlete_id = NULL, requested_at = NULL WHERE athlete_id = ? AND NOT EXISTS (SELECT 1 FROM athletes WHERE id = ?)",
      args: [id, id],
    },
  ], "write");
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

export async function startGoogle(f: FormData) {
  if (!googleEnabled()) redirect("/");
  const asked = str(f, "intent");
  const intent: Intent = asked === "admin" || asked === "link" ? asked : "login";
  if (intent === "link") await requireAdmin();
  redirect(await beginGoogle(intent, str(f, "code")));
}

export async function requestJoin(_: FormState, f: FormData): Promise<FormState> {
  const me = await currentMember();
  if (!me) redirect("/me");
  const name = str(f, "name");
  if (!name || name.length > 40) return { error: "Name needs 1–40 characters." };
  await (await db()).execute({
    sql: "UPDATE members SET name=?, want_short=?, want_main=?, requested_at=? WHERE id=? AND athlete_id IS NULL",
    args: [name, f.get("short") ? 1 : 0, f.get("main") ? 1 : 0, Date.now(), me.id],
  });
  refresh();
  redirect("/me");
}

export async function approveMember(_: FormState, f: FormData): Promise<FormState> {
  await requireAdmin();
  const memberId = str(f, "id");
  const existing = str(f, "athlete");
  const c = await db();
  const m = (await c.execute({
    sql: "SELECT * FROM members WHERE id = ? AND athlete_id IS NULL AND requested_at IS NOT NULL", args: [memberId],
  })).rows[0];
  if (!m) return { error: "That request was already handled." };
  const athleteId = existing || randomUUID();
  if (existing && !(await c.execute({ sql: "SELECT 1 FROM athletes WHERE id = ?", args: [existing] })).rows.length)
    return { error: "That athlete no longer exists." };
  const link = { sql: "UPDATE members SET athlete_id = ? WHERE id = ? AND athlete_id IS NULL", args: [athleteId, memberId] };
  try {
    await c.batch(existing ? [link] : [
      { sql: "INSERT INTO athletes VALUES (?,?,?,?)", args: [athleteId, m.name, m.want_short, m.want_main] }, link,
    ], "write");
  } catch (e) {
    if (String(e).includes("UNIQUE"))
      return { error: existing ? "Someone else is already linked to that athlete." : `There's already an athlete called ${m.name}. Link to them instead.` };
    throw e;
  }
  refresh();
  return { ok: "Approved.", at: Date.now() };
}

export async function declineMember(f: FormData) {
  await requireAdmin();
  await (await db()).execute({
    sql: "UPDATE members SET requested_at = NULL WHERE id = ? AND athlete_id IS NULL", args: [str(f, "id")],
  });
  refresh();
}

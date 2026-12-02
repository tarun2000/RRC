"use server";
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { checkSplit } from "@/lib/winnings";
import { checkLogin, endSession, requireAdmin, startSession } from "@/lib/auth";
import { WEEKS, SEASON_END, SEASON_START, SPORTS, fmtDate, fmtDuration, isDate, todayIST, type Sport } from "@/lib/challenges";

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
  const key = await throttleKey("login");
  if (await isThrottled(key)) return { error: "Too many attempts. Wait 15 minutes and try again." };
  if (!checkLogin(str(f, "email"), String(f.get("password") ?? ""))) {
    await recordFailure(key);
    return { error: "That email and password don't match." };
  }
  await startSession();
  redirect("/admin");
}

export async function logout() {
  await endSession();
  redirect("/");
}

export async function saveActivity(_: FormState, f: FormData): Promise<FormState> {
  await requireAdmin();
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
    args: [randomUUID(), athleteId, sport, date, seconds, link, "admin", Date.now()],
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
  const [short, main] = [f.get("short") ? 1 : 0, f.get("main") ? 1 : 0];
  const flags = [short, main, short && f.get("paidShort") ? 1 : 0, main && f.get("paidMain") ? 1 : 0];
  const c = await db();
  try {
    if (id) await c.execute({ sql: "UPDATE athletes SET name=?, in_short=?, in_main=?, paid_short=?, paid_main=? WHERE id=?", args: [name, ...flags, id] });
    else await c.execute({ sql: "INSERT INTO athletes (id, name, in_short, in_main, paid_short, paid_main) VALUES (?,?,?,?,?,?)", args: [randomUUID(), name, ...flags] });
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
  await (await db()).batch([
    { sql: "DELETE FROM athletes WHERE id = ? AND NOT EXISTS (SELECT 1 FROM activities WHERE athlete_id = athletes.id)", args: [str(f, "id")] },
    "DELETE FROM photos WHERE athlete_id NOT IN (SELECT id FROM athletes)",
  ], "write");
  refresh();
}

/** The browser sends a small square JPEG; anything else is refused. */
export async function savePhoto(f: FormData): Promise<FormState> {
  await requireAdmin();
  const file = f.get("photo");
  if (!(file instanceof Blob) || file.size > 100_000) return { error: "That photo is too big." };
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) return { error: "That file isn't a photo." };
  const r = await (await db()).execute({
    sql: `INSERT INTO photos SELECT ?, id, ? FROM athletes WHERE id = ?
          ON CONFLICT (athlete_id) DO UPDATE SET id = excluded.id, data = excluded.data`,
    args: [randomUUID(), bytes, str(f, "id")],
  });
  if (!r.rowsAffected) return { error: "That athlete no longer exists." };
  refresh();
  return { ok: "Saved." };
}

export async function removePhoto(f: FormData) {
  await requireAdmin();
  await (await db()).execute({ sql: "DELETE FROM photos WHERE athlete_id = ?", args: [str(f, "id")] });
  refresh();
}

export async function confirmWeek(f: FormData) {
  await requireAdmin();
  const week = WEEKS.find((w) => w.start === str(f, "week"));
  const athlete = str(f, "athlete");
  if (!week || week.end >= todayIST()) return;
  // Eligibility and the one-win rule are re-checked here, in the same statement as the write.
  await (await db()).execute({
    sql: `INSERT INTO weekly_winners SELECT ?, id FROM athletes
          WHERE id = ? AND in_main = 1 AND paid_main = 1
            AND (EXISTS (SELECT 1 FROM settings WHERE key = 'repeat_weekly_wins' AND value = '1')
              OR NOT EXISTS (SELECT 1 FROM weekly_winners WHERE athlete_id = ? AND week_start <> ?))
          ON CONFLICT (week_start) DO UPDATE SET athlete_id = excluded.athlete_id`,
    args: [week.start, athlete, athlete, week.start],
  });
  refresh();
}
export async function reopenWeek(f: FormData) {
  await requireAdmin();
  await (await db()).execute({ sql: "DELETE FROM weekly_winners WHERE week_start = ?", args: [str(f, "week")] });
  refresh();
}

export async function saveSplit(_: FormState, f: FormData): Promise<FormState> {
  await requireAdmin();
  const board = str(f, "board");
  if (board !== "short" && board !== "main") return { error: "Pick a challenge." };
  const values = ["first", "second", "third"].map((k) => str(f, k));
  values.push(board === "main" ? str(f, "weekly") : "0"); // only the main challenge keeps a weekly reserve
  const error = checkSplit(values);
  if (error) return { error };
  await (await db()).execute({
    sql: `INSERT INTO prize_split (board, first, second, third, weekly) VALUES (?,?,?,?,?)
          ON CONFLICT (board) DO UPDATE SET first = excluded.first, second = excluded.second, third = excluded.third, weekly = excluded.weekly`,
    args: [board, ...values.map(Number)],
  });
  refresh();
  return { ok: "Saved. Prizes now use these percentages.", at: Date.now() };
}

export async function setRepeatWins(allow: boolean) {
  await requireAdmin();
  await (await db()).execute({
    sql: "INSERT INTO settings VALUES ('repeat_weekly_wins', ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value",
    args: [allow === true ? "1" : "0"],
  });
  refresh();
}

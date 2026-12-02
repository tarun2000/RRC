import "server-only";
import { db } from "./db";
import { CHALLENGES, WEIGHT, addDays, rank, todayIST, weeklyResults, type BoardId, type Sport } from "./challenges";
import type { Splits } from "./winnings";

export type Athlete = { id: string; name: string; inShort: boolean; inMain: boolean; paidShort: boolean; paidMain: boolean; photo: string | null; logged: number };
export type Activity = {
  id: string; athleteId: string; athlete: string; sport: Sport; date: string; seconds: number;
  link: string | null;
};

// Built from constants, never from input.
const COUNTED = `x.seconds * (CASE x.sport ${Object.entries(WEIGHT).map(([s, w]) => `WHEN '${s}' THEN ${w}`).join(" ")} END)`;

/** Everyone, including people who haven't paid or entered; see `rank` for how they are placed. */
export async function getBoard(board: BoardId, start: string, end: string) {
  // Weekly: earlier winners keep their place in the list but hold no position, unless repeat wins are allowed.
  const barred = board === "weekly" && start <= todayIST()
    ? (await getWeeklyResults(addDays(end, 1))).results.find((w) => w.start === start)?.barred : undefined;
  const { rows } = await (await db()).execute({
    sql: `SELECT a.id, a.name, a.in_short, a.in_main, a.paid_short, a.paid_main, p.id AS photo, COALESCE(SUM(${COUNTED}), 0) AS points, COUNT(x.id) AS count
          FROM athletes a LEFT JOIN photos p ON p.athlete_id = a.id
          LEFT JOIN activities x ON x.athlete_id = a.id AND x.date BETWEEN ? AND ?
          GROUP BY a.id ORDER BY a.name`,
    args: [start, end],
  });
  return rank(rows.map((r) => ({
    id: String(r.id), name: String(r.name), photo: r.photo ? String(r.photo) : null, seconds: Math.round(Number(r.points) / 100), count: Number(r.count),
    entered: board === "weekly" || !!(board === "short" ? r.in_short : r.in_main),
    paid: board === "weekly" ? !barred?.has(String(r.id)) : !!(board === "short" ? r.paid_short : r.paid_main),
    wonWeek: barred?.get(String(r.id)) ?? null,
  })));
}
export type BoardRow = Awaited<ReturnType<typeof getBoard>>[number];

export async function listAthletes(): Promise<Athlete[]> {
  const { rows } = await (await db()).execute(
    `SELECT a.*, p.id AS photo, COUNT(x.id) AS logged FROM athletes a LEFT JOIN photos p ON p.athlete_id = a.id
     LEFT JOIN activities x ON x.athlete_id = a.id
     GROUP BY a.id ORDER BY a.name COLLATE NOCASE`);
  return rows.map((r) => ({
    id: String(r.id), name: String(r.name), inShort: !!r.in_short, inMain: !!r.in_main, paidShort: !!r.paid_short, paidMain: !!r.paid_main,
    photo: r.photo ? String(r.photo) : null, logged: Number(r.logged),
  }));
}

export async function listActivities(
  o: { start?: string; end?: string; athleteId?: string; board?: BoardId; limit?: number } = {},
): Promise<Activity[]> {
  const entered = o.board === "short" ? "AND a.in_short = 1" : o.board === "main" ? "AND a.in_main = 1" : "";
  const { rows } = await (await db()).execute({
    sql: `SELECT x.*, a.name AS athlete FROM activities x
          JOIN athletes a ON a.id = x.athlete_id
          WHERE x.date BETWEEN ? AND ? AND (? IS NULL OR x.athlete_id = ?) ${entered}
          ORDER BY x.date DESC, x.created_at DESC LIMIT ?`,
    args: [o.start ?? "0000", o.end ?? "9999", o.athleteId ?? null, o.athleteId ?? null, o.limit ?? 1000],
  });
  return rows.map((r) => ({
    id: String(r.id), athleteId: String(r.athlete_id), athlete: String(r.athlete), sport: r.sport as Sport,
    date: String(r.date), seconds: Number(r.seconds), link: r.link ? String(r.link) : null,
  }));
}

export async function getSplits(): Promise<Splits> {
  const out: Splits = { short: CHALLENGES.short, main: CHALLENGES.main };
  const { rows } = await (await db()).execute("SELECT * FROM prize_split");
  for (const r of rows) {
    out[r.board as "short" | "main"] = { shares: [Number(r.first), Number(r.second), Number(r.third)], weeklyShare: Number(r.weekly) };
  }
  return out;
}

export async function getRepeatWins() {
  const { rows } = await (await db()).execute("SELECT value FROM settings WHERE key = 'repeat_weekly_wins'");
  return rows[0]?.value === "1";
}

/** Weeks that ended before `before`; pass a later day to include the week in progress. */
export async function getWeeklyResults(before = todayIST()) {
  const c = await db();
  const [athletes, sums, fixed, repeat] = await Promise.all([
    listAthletes(),
    c.execute(`SELECT x.athlete_id AS id, x.date AS date, SUM(${COUNTED}) AS points FROM activities x GROUP BY x.athlete_id, x.date`),
    c.execute("SELECT * FROM weekly_winners"),
    getRepeatWins(),
  ]);
  const times = (start: string, end: string) => {
    const m = new Map<string, number>();
    for (const r of sums.rows) {
      const d = String(r.date);
      if (d >= start && d <= end) m.set(String(r.id), (m.get(String(r.id)) ?? 0) + Number(r.points));
    }
    return m;
  };
  const entrants = athletes.filter((a) => a.inMain && a.paidMain);
  const name = new Map(athletes.map((a) => [a.id, a.name]));
  const results = weeklyResults(before, times, new Set(entrants.map((a) => a.id)),
    new Map(fixed.rows.map((r) => [String(r.week_start), String(r.athlete_id)])), repeat);
  return { results, name, entrants, repeat };
}

import "server-only";
import { db } from "./db";
import { rank, type BoardId, type Sport } from "./challenges";

export type Athlete = { id: string; name: string; inShort: boolean; inMain: boolean; logged: number };
export type Activity = {
  id: string; athleteId: string; athlete: string; sport: Sport; date: string; seconds: number;
  link: string | null; by: string | null;
};

export async function getBoard(board: BoardId, start: string, end: string) {
  const entered = board === "short" ? "AND a.in_short = 1" : board === "main" ? "AND a.in_main = 1" : "";
  const { rows } = await (await db()).execute({
    sql: `SELECT a.id, a.name, COALESCE(SUM(x.seconds), 0) AS seconds, COUNT(x.id) AS count
          FROM athletes a LEFT JOIN activities x ON x.athlete_id = a.id AND x.date BETWEEN ? AND ?
          WHERE 1 = 1 ${entered} GROUP BY a.id ORDER BY a.name`,
    args: [start, end],
  });
  return rank(rows.map((r) => ({
    id: String(r.id), name: String(r.name), seconds: Number(r.seconds), count: Number(r.count),
  })));
}
export type BoardRow = Awaited<ReturnType<typeof getBoard>>[number];

export async function listAthletes(): Promise<Athlete[]> {
  const { rows } = await (await db()).execute(
    `SELECT a.*, COUNT(x.id) AS logged FROM athletes a LEFT JOIN activities x ON x.athlete_id = a.id
     GROUP BY a.id ORDER BY a.name COLLATE NOCASE`);
  return rows.map((r) => ({
    id: String(r.id), name: String(r.name), inShort: !!r.in_short, inMain: !!r.in_main, logged: Number(r.logged),
  }));
}

export async function listActivities(
  o: { start?: string; end?: string; athleteId?: string; board?: BoardId; limit?: number } = {},
): Promise<Activity[]> {
  const entered = o.board === "short" ? "AND a.in_short = 1" : o.board === "main" ? "AND a.in_main = 1" : "";
  const { rows } = await (await db()).execute({
    sql: `SELECT x.*, a.name AS athlete, u.username AS by FROM activities x
          JOIN athletes a ON a.id = x.athlete_id LEFT JOIN admins u ON u.id = x.created_by
          WHERE x.date BETWEEN ? AND ? AND (? IS NULL OR x.athlete_id = ?) ${entered}
          ORDER BY x.date DESC, x.created_at DESC LIMIT ?`,
    args: [o.start ?? "0000", o.end ?? "9999", o.athleteId ?? null, o.athleteId ?? null, o.limit ?? 1000],
  });
  return rows.map((r) => ({
    id: String(r.id), athleteId: String(r.athlete_id), athlete: String(r.athlete), sport: r.sport as Sport,
    date: String(r.date), seconds: Number(r.seconds), link: r.link ? String(r.link) : null,
    by: r.by ? String(r.by) : null,
  }));
}

export async function listRequests() {
  const { rows } = await (await db()).execute(
    "SELECT * FROM members WHERE requested_at IS NOT NULL AND athlete_id IS NULL ORDER BY requested_at");
  return rows.map((r) => ({
    id: String(r.id), name: String(r.name), email: String(r.email), short: !!r.want_short, main: !!r.want_main,
  }));
}
export async function linkedAthleteIds() {
  const { rows } = await (await db()).execute("SELECT athlete_id FROM members WHERE athlete_id IS NOT NULL");
  return new Set(rows.map((r) => String(r.athlete_id)));
}

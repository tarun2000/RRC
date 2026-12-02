// All dates are plain YYYY-MM-DD strings in IST; they compare correctly as strings.
export type BoardId = "weekly" | "short" | "main";

export const CHALLENGES = {
  short: {
    id: "short", tab: "Short", name: "TSW25K Countdown", race: "Tata Steel World 25K",
    start: "2026-11-14", end: "2026-12-19", fee: 20,
  },
  main: {
    id: "main", tab: "Main", name: "Mumbai Marathon Countdown", race: "Tata Mumbai Marathon",
    start: "2026-11-14", end: "2027-01-16", fee: 101,
  },
} as const;

export const SEASON_START = CHALLENGES.main.start;
export const SEASON_END = CHALLENGES.main.end;

export const SPORTS = ["run", "swim", "ride", "football"] as const;
export type Sport = (typeof SPORTS)[number];
export const SPORT_LABEL: Record<Sport, string> = {
  run: "Running", swim: "Swimming", ride: "Cycling", football: "Football",
};

const DAY = 86_400_000;

export function todayIST(now = new Date()): string {
  return new Date(now.getTime() + 5.5 * 3_600_000).toISOString().slice(0, 10);
}
export function isDate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(s + "T00:00:00Z");
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}
export function addDays(date: string, n: number): string {
  return new Date(Date.parse(date + "T00:00:00Z") + n * DAY).toISOString().slice(0, 10);
}
export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(b) - Date.parse(a)) / DAY);
}
export function clampDate(d: string, lo: string, hi: string): string {
  return d < lo ? lo : d > hi ? hi : d;
}
/** Monday of the week that contains `date`. */
export function mondayOf(date: string): string {
  const dow = new Date(date + "T00:00:00Z").getUTCDay();
  return addDays(date, -((dow + 6) % 7));
}
/** Monday–Sunday, trimmed to the season so the first and last weeks can be short. */
export function weekOf(date: string) {
  const monday = mondayOf(clampDate(date, SEASON_START, SEASON_END));
  const first = mondayOf(SEASON_START);
  const last = mondayOf(SEASON_END);
  return {
    monday,
    number: daysBetween(first, monday) / 7 + 1,
    total: daysBetween(first, last) / 7 + 1,
    start: clampDate(monday, SEASON_START, SEASON_END),
    end: clampDate(addDays(monday, 6), SEASON_START, SEASON_END),
    prev: monday > first ? addDays(monday, -7) : null,
    next: monday < last ? addDays(monday, 7) : null,
  };
}
export type Phase = "upcoming" | "live" | "over";
export function phaseOf(start: string, end: string, today: string): Phase {
  return today < start ? "upcoming" : today > end ? "over" : "live";
}
export function fmtDate(d: string, weekday = false): string {
  return new Date(d + "T00:00:00Z").toLocaleDateString("en-GB", {
    day: "numeric", month: "short", timeZone: "UTC", ...(weekday ? { weekday: "short" } : {}),
  });
}
export function fmtDuration(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}
/** Equal time shares a rank; the next rank is skipped (1, 1, 3). */
export function rank<T extends { seconds: number }>(rows: T[]): (T & { rank: number })[] {
  const sorted = [...rows].sort((a, b) => b.seconds - a.seconds);
  let r = 0;
  return sorted.map((row, i) => {
    if (i === 0 || row.seconds !== sorted[i - 1].seconds) r = i + 1;
    return { ...row, rank: r };
  });
}

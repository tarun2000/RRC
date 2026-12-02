// All dates are plain YYYY-MM-DD strings in IST; they compare correctly as strings.
export type BoardId = "weekly" | "short" | "main";

export const CHALLENGES = {
  short: {
    id: "short", tab: "Short", name: "TSW25K Countdown", race: "Tata Steel World 25K",
    start: "2026-11-14", end: "2026-12-19", fee: 20, shares: [50, 30, 20], weeklyShare: 0,
  },
  main: {
    id: "main", tab: "Main", name: "Mumbai Marathon Countdown", race: "Tata Mumbai Marathon",
    start: "2026-11-14", end: "2027-01-16", fee: 101, shares: [33, 22, 13], weeklyShare: 32,
  },
} as const;

export const SEASON_START = CHALLENGES.main.start;
export const SEASON_END = CHALLENGES.main.end;

export const SPORTS = ["run", "swim", "ride", "football"] as const;
export type Sport = (typeof SPORTS)[number];
export const SPORT_LABEL: Record<Sport, string> = {
  run: "Running", swim: "Swimming", ride: "Cycling", football: "Football",
};

/** Percent of recorded time that counts. Recorded durations are never changed. */
export const WEIGHT: Record<Sport, number> = { run: 100, football: 100, ride: 50, swim: 150 };
export const counted = (sport: Sport, seconds: number) => (seconds * WEIGHT[sport]) / 100;
/** Admins may still enter activities this many days after a challenge ends. */
export const GRACE_DAYS = 2;
/** The first week is long: it runs to the second Sunday. */
export const FIRST_WEEK_END = "2026-11-22";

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
/** Week 1 runs 14–22 Nov, then Monday–Sunday, with a shorter final week. */
export const WEEKS: { number: number; start: string; end: string }[] = (() => {
  const weeks = [{ number: 1, start: SEASON_START as string, end: FIRST_WEEK_END }];
  for (let s = addDays(FIRST_WEEK_END, 1); s <= SEASON_END; s = addDays(s, 7)) {
    weeks.push({ number: weeks.length + 1, start: s, end: clampDate(addDays(s, 6), s, SEASON_END) });
  }
  return weeks;
})();
export function weekOf(date: string) {
  const d = clampDate(date, SEASON_START, SEASON_END);
  const i = WEEKS.findIndex((w) => d <= w.end);
  return { ...WEEKS[i], total: WEEKS.length, prev: WEEKS[i - 1]?.start ?? null, next: WEEKS[i + 1]?.start ?? null };
}
/** Whole rupees by largest remainder, so the parts always add up to the total. */
export function splitRupees(total: number, shares: readonly number[]): number[] {
  const sum = shares.reduce((a, b) => a + b, 0);
  const out = shares.map((s) => Math.floor((total * s) / sum));
  const order = shares.map((s, i) => ({ i, rest: (total * s) % sum })).sort((a, b) => b.rest - a.rest || a.i - b.i);
  let left = total - out.reduce((a, b) => a + b, 0);
  for (const { i } of order) if (left-- > 0) out[i]++;
  return out;
}
/** Place prizes, plus the amount for each week when the challenge keeps a weekly reserve. */
export function prizes(c: { shares: readonly number[]; weeklyShare: number }, pool: number) {
  const parts = splitRupees(pool, [...c.shares, c.weeklyShare]);
  const reserve = parts.pop()!;
  return { places: parts, weekly: c.weeklyShare ? splitRupees(reserve, WEEKS.map(() => 1)) : [] };
}

export type WeekResult = {
  number: number; start: string; end: string; winner: string | null; tied: string[]; confirmed: boolean;
  /** Already won another week, so out of the running for this one: athlete id to the week they won. */
  barred: Map<string, number>;
};
/**
 * Finished weeks in order. Only paid main entrants can win, once each unless `repeat`. A confirmed winner is final;
 * everything else is worked out from current times, and ties wait for the admin.
 */
export function weeklyResults(
  today: string, times: (start: string, end: string) => Map<string, number>,
  eligible: Set<string>, confirmed: Map<string, string>, repeat = false,
): WeekResult[] {
  const won = new Map(WEEKS.filter((w) => confirmed.has(w.start)).map((w) => [confirmed.get(w.start)!, w.number]));
  const before = new Map<string, number>(); // winners of the weeks already walked through
  return WEEKS.filter((w) => w.end < today).map((w) => {
    const fixed = confirmed.get(w.start);
    if (fixed) {
      const barred = new Map(repeat ? [] : [...before].filter(([id]) => id !== fixed));
      before.set(fixed, w.number);
      return { ...w, winner: fixed, tied: [], confirmed: true, barred };
    }
    const barred = new Map(repeat ? [] : won);
    const rows = [...times(w.start, w.end)].filter(([id, s]) => s > 0 && eligible.has(id) && !barred.has(id));
    const best = Math.max(0, ...rows.map(([, s]) => s));
    const top = rows.filter(([, s]) => s === best).map(([id]) => id);
    if (top.length === 1) {
      won.set(top[0], w.number);
      before.set(top[0], w.number);
    }
    return { ...w, winner: top.length === 1 ? top[0] : null, tied: top.length > 1 ? top : [], confirmed: false, barred };
  });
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
export function ordinal(n: number) {
  const s = n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th";
  return `${n}${s}`;
}
/**
 * Only paid athletes hold a position; equal time shares one and the next is skipped (1, 1, 3).
 * Everyone else sits where their time puts them, with the position they would have if they paid.
 */
export function rank<T extends { seconds: number; paid: boolean }>(rows: T[]): (T & { rank: number | null; wouldBe: number })[] {
  return [...rows]
    .sort((a, b) => b.seconds - a.seconds || Number(b.paid) - Number(a.paid))
    .map((row) => {
      const place = 1 + rows.filter((r) => r.paid && r.seconds > row.seconds).length;
      return { ...row, rank: row.paid ? place : null, wouldBe: place };
    });
}

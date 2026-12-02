import { addDays } from "./challenges.ts";
import type { Series } from "./trends.ts";

export const RECENT_DAYS = 7;

export type Duel = {
  /** Positive when A is ahead, per day. */
  gap: number[];
  changes: { day: string; leader: "a" | "b" }[];
  daysAhead: { a: number; b: number };
  daysWon: { a: number; b: number };
  recent: { a: number; b: number; days: number };
  /** Null when level, when the gap isn't shrinking, or when there's nothing left to race for. */
  catchUp: { chaser: "a" | "b"; date: string; inTime: boolean } | null;
};

export const recentGain = (s: Series) => {
  const n = s.cum.length;
  return (s.cum[n - 1] ?? 0) - (n > RECENT_DAYS ? s.cum[n - 1 - RECENT_DAYS] : 0);
};

export function buildDuel(a: Series, b: Series, days: string[], end: string, today: string): Duel {
  const n = days.length;
  const gap = days.map((_, i) => a.cum[i] - b.cum[i]);
  const changes: Duel["changes"] = [];
  const daysAhead = { a: 0, b: 0 }, daysWon = { a: 0, b: 0 };
  for (let i = 0; i < n; i++) {
    const day = (s: Series) => s.cum[i] - (i ? s.cum[i - 1] : 0);
    if (day(a) > day(b)) daysWon.a++;
    else if (day(b) > day(a)) daysWon.b++;
    if (gap[i] === 0) continue; // level doesn't hand the lead to anyone
    const leader = gap[i] > 0 ? "a" : "b";
    daysAhead[leader]++;
    if (changes.at(-1)?.leader !== leader) changes.push({ day: days[i], leader });
  }
  const span = Math.min(RECENT_DAYS, n);
  const recent = { a: recentGain(a), b: recentGain(b), days: span };
  const now = gap[n - 1] ?? 0;
  let catchUp: Duel["catchUp"] = null;
  if (now !== 0 && span > 0 && today <= end) {
    const chaser = now > 0 ? "b" : "a";
    const closing = (now > 0 ? recent.b - recent.a : recent.a - recent.b) / span;
    if (closing > 0) {
      const date = addDays(days[n - 1], Math.ceil(Math.abs(now) / closing));
      catchUp = { chaser, date, inTime: date <= end };
    }
  }
  return { gap, changes, daysAhead, daysWon, recent, catchUp };
}

/** Neighbours on the board with time logged, tightest first. */
export function closestPairs(series: Series[]) {
  const ranked = [...series].filter((s) => (s.cum.at(-1) ?? 0) > 0).sort((x, y) => y.cum.at(-1)! - x.cum.at(-1)!);
  return ranked.slice(1).map((chaser, i) => {
    const leader = ranked[i];
    return { leader, chaser, gap: leader.cum.at(-1)! - chaser.cum.at(-1)!, closing: recentGain(chaser) - recentGain(leader) };
  }).sort((x, y) => x.gap - y.gap);
}

/** First athlete, second athlete. Validated as a colour-blind safe pair on white. */
export const RIVAL_COLORS = ["#257de0", "#ec4647"];

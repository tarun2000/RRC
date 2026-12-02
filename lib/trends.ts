import { WEIGHT, addDays, daysBetween, type Sport } from "./challenges.ts";

type Act = { athleteId: string; sport: Sport; date: string; seconds: number };
export type Series = {
  id: string; name: string; cum: number[]; place: number[];
  /** Index into the chart colours, or null for athletes drawn in grey. */
  color: number | null;
  activities: number; activeDays: number; streak: number; longest: number; daysLed: number;
};
export type Spell = { leaders: string[]; from: string; to: string; days: number; margin: number };
export type Trends = { days: string[]; series: Series[]; spells: Spell[]; bestDay: { id: string; date: string; seconds: number } | null };
/** Validated for all pairs, colour-blind safe, on white. Anyone outside contention is drawn in grey. */
export const COLORS = ["#2a78d6", "#1baf7a", "#eda100", "#008300", "#4a3aa7"];

/** End-of-day standings from `start` to `last`, counted time, one entry per day. */
export function buildTrends(athletes: { id: string; name: string }[], acts: Act[], start: string, last: string): Trends {
  const n = Math.max(0, daysBetween(start, last) + 1);
  const days = Array.from({ length: n }, (_, i) => addDays(start, i));
  let bestDay: Trends["bestDay"] = null;

  const series: Series[] = athletes.map(({ id, name }) => {
    const points = new Array<number>(n).fill(0);
    const active = new Set<number>();
    let activities = 0, longest = 0;
    for (const a of acts) {
      if (a.athleteId !== id) continue;
      const i = daysBetween(start, a.date);
      if (i < 0 || i >= n) continue;
      points[i] += a.seconds * WEIGHT[a.sport]; // in hundredths, so halves stay exact
      active.add(i);
      activities++;
      longest = Math.max(longest, a.seconds);
    }
    let sum = 0, run = 0, streak = 0;
    const cum = points.map((p, i) => {
      run = active.has(i) ? run + 1 : 0;
      streak = Math.max(streak, run);
      const seconds = Math.round(p / 100);
      if (seconds > 0 && seconds > (bestDay?.seconds ?? 0)) bestDay = { id, date: days[i], seconds };
      sum += p;
      return Math.round(sum / 100);
    });
    return { id, name, cum, place: [], color: null, activities, activeDays: active.size, streak, longest, daysLed: 0 };
  });

  const spells: Spell[] = [];
  const contenders: string[] = [];
  for (let i = 0; i < n; i++) {
    const totals = series.map((s) => s.cum[i]);
    for (const s of series) s.place[i] = 1 + totals.filter((t) => t > s.cum[i]).length;
    const top = Math.max(0, ...totals);
    if (top === 0) continue;
    const lead = series.filter((s) => s.cum[i] === top);
    for (const s of lead) {
      s.daysLed++;
      if (!contenders.includes(s.id)) contenders.push(s.id);
    }
    const ids = lead.map((s) => s.id).sort();
    const margin = lead.length > 1 ? 0 : top - Math.max(0, ...totals.filter((t) => t < top));
    const prev = spells.at(-1);
    if (prev && prev.leaders.join() === ids.join()) Object.assign(prev, { to: days[i], days: prev.days + 1, margin });
    else spells.push({ leaders: ids, from: days[i], to: days[i], days: 1, margin });
  }
  // Colour goes to people who have led, in the order they first did, then the current front runners.
  // Order of first leading doesn't change as new days are added, so leaders keep their colour.
  const now = [...series].filter((s) => (s.cum[n - 1] ?? 0) > 0).sort((a, b) => b.cum[n - 1] - a.cum[n - 1]);
  for (const s of now) if (!contenders.includes(s.id)) contenders.push(s.id);
  contenders.slice(0, COLORS.length).forEach((id, c) => (series.find((s) => s.id === id)!.color = c));
  series.sort((a, b) => (b.cum[n - 1] ?? 0) - (a.cum[n - 1] ?? 0) || a.name.localeCompare(b.name));
  return { days, series, spells, bestDay };
}

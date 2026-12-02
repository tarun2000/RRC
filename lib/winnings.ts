import { CHALLENGES, GRACE_DAYS, addDays, ordinal, prizes, splitRupees, type WeekResult } from "./challenges.ts";

export type Split = { shares: readonly number[]; weeklyShare: number };
export type Splits = { short: Split; main: Split };
export type Line = { label: string; amount: number; banked: boolean; note?: string };
type Row = { id: string; seconds: number; paid: boolean };

/**
 * Banked money can no longer move on times: weeks the admin has confirmed, and places in a challenge
 * that has closed without a tie. In play is what people would take if everything stopped right now.
 * A tie is shared evenly until the admin decides it. `weeks` runs up to and including the current week.
 */
export function winnings(
  today: string, boards: { short: Row[]; main: Row[] }, weeks: WeekResult[], splits: Splits,
) {
  const lines = new Map<string, Line[]>();
  const add = (id: string, line: Line) => line.amount > 0 && lines.set(id, [...(lines.get(id) ?? []), line]);
  const pool = { short: 0, main: 0 };
  let weekly: number[] = [];

  for (const board of ["main", "short"] as const) {
    const c = CHALLENGES[board];
    const paid = boards[board].filter((r) => r.paid);
    pool[board] = paid.length * c.fee;
    const prize = prizes(splits[board], pool[board]);
    if (board === "main") weekly = prize.weekly;
    const name = board === "main" ? "Mumbai Marathon" : "TSW25K";
    const closed = today > addDays(c.end, GRACE_DAYS);
    const moved = paid.filter((r) => r.seconds > 0);
    for (const seconds of new Set(moved.map((r) => r.seconds))) {
      const tied = moved.filter((r) => r.seconds === seconds);
      const place = moved.filter((r) => r.seconds > seconds).length;
      const sum = prize.places.slice(place, place + tied.length).reduce((a, b) => a + b, 0);
      const parts = splitRupees(sum, tied.map(() => 1));
      tied.forEach((r, i) => add(r.id, {
        label: `${name}, ${ordinal(place + 1)} place`, amount: parts[i], banked: closed && tied.length === 1,
        note: tied.length > 1 ? "tied, shared for now" : undefined,
      }));
    }
  }

  weeks.forEach((w) => {
    const amount = weekly[w.number - 1] ?? 0;
    const label = `Week ${w.number}`;
    if (w.winner) {
      add(w.winner, {
        label: `${label}${w.confirmed ? " winner" : w.end < today ? " winner" : ", leading"}`, amount, banked: w.confirmed,
        note: !w.confirmed && w.end < today ? "waiting for the admin to confirm" : undefined,
      });
    } else if (w.tied.length) {
      const parts = splitRupees(amount, w.tied.map(() => 1));
      w.tied.forEach((id, i) => add(id, { label, amount: parts[i], banked: false, note: "tied, shared for now" }));
    }
  });

  const people = [...lines].map(([id, list]) => {
    const total = (banked: boolean) => list.filter((l) => l.banked === banked).reduce((a, l) => a + l.amount, 0);
    return { id, lines: list.sort((a, b) => Number(b.banked) - Number(a.banked)), banked: total(true), inPlay: total(false) };
  }).sort((a, b) => b.banked + b.inPlay - a.banked - a.inPlay || b.banked - a.banked);
  const banked = people.reduce((s, p) => s + p.banked, 0);
  const inPlay = people.reduce((s, p) => s + p.inPlay, 0);
  return { people, banked, inPlay, pool: pool.short + pool.main, open: pool.short + pool.main - banked - inPlay };
}

/** Percentages as typed by an admin: whole numbers that add up to 100. */
export function checkSplit(values: string[]): string | null {
  if (values.some((v) => !/^\d{1,3}$/.test(v))) return "Use whole numbers from 0 to 100.";
  const sum = values.reduce((a, v) => a + Number(v), 0);
  return sum === 100 ? null : `The percentages add up to ${sum}. They need to add up to 100.`;
}

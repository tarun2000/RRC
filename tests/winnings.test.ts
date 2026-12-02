import test from "node:test";
import assert from "node:assert/strict";
import { CHALLENGES, WEEKS, type WeekResult } from "../lib/challenges.ts";
import { checkSplit, winnings, type Splits } from "../lib/winnings.ts";

const splits: Splits = { short: CHALLENGES.short, main: CHALLENGES.main };
const row = (id: string, seconds: number, paid = true) => ({ id, seconds, paid });
const main = [row("a", 90), row("b", 80), row("c", 70), row("d", 0), row("x", 100, false), row("e", 0), row("f", 0), row("g", 0), row("h", 0)]; // 8 paid, 808
const wk = (i: number, o: Partial<WeekResult>): WeekResult => ({ ...WEEKS[i], winner: null, tied: [], confirmed: false, barred: new Map(), ...o });
const of = (r: ReturnType<typeof winnings>, id: string) => { const p = r.people.find((x) => x.id === id); return p && [p.banked, p.inPlay]; };

test("leading is in play, a confirmed week is banked, unpaid get nothing", () => {
  const r = winnings("2026-12-03", { main, short: [] }, [wk(0, { winner: "a", confirmed: true }), wk(1, { winner: "c" }), wk(2, { tied: ["b", "d"] })], splits);
  const w = 29; // 808 * 32% = 258 over 9 weeks: six at 29, three at 28
  assert.deepEqual(of(r, "a"), [w, 267]);
  assert.deepEqual(of(r, "b"), [0, 178 + 15]);
  assert.deepEqual(of(r, "c"), [0, 105 + w]);
  assert.deepEqual(of(r, "d"), [0, 14]);
  assert.equal(of(r, "x"), undefined);
  assert.equal(r.banked + r.inPlay + r.open, 808);
});
test("a closed challenge is banked after the grace period, ties stay in play", () => {
  const short = [row("a", 9), row("b", 5), row("c", 5)]; // 60: 30/18/12
  assert.deepEqual(of(winnings("2026-12-21", { main: [], short }, [], splits), "a"), [0, 30]);
  const r = winnings("2026-12-22", { main: [], short }, [], splits);
  assert.deepEqual([of(r, "a"), of(r, "b"), of(r, "c")], [[30, 0], [0, 15], [0, 15]]);
});
test("a changed split moves the money", () => {
  const r = winnings("2026-12-03", { main, short: [] }, [wk(0, { winner: "a", confirmed: true })], { ...splits, main: { shares: [20, 20, 10], weeklyShare: 50 } });
  assert.deepEqual(of(r, "a"), [45, 162]);
  assert.equal(r.banked + r.inPlay + r.open, 808);
  assert.equal(winnings("2026-12-03", { main, short: [] }, [wk(0, { winner: "a" })], { ...splits, main: { shares: [50, 30, 20], weeklyShare: 0 } }).open, 0);
});
test("split check", () => {
  assert.equal(checkSplit(["33", "22", "13", "32"]), null);
  for (const bad of [["33", "22", "13", "31"], ["-10", "60", "50"], ["33.5", "66.5"], ["", "100"]]) assert.ok(checkSplit(bad));
});

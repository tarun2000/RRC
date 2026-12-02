import test from "node:test";
import assert from "node:assert/strict";
import { WEEKS, ordinal, counted, prizes, weeklyResults, weekOf, rank, todayIST, isDate, fmtDuration, phaseOf, CHALLENGES } from "../lib/challenges.ts";

test("week 1 is 14–22 Nov, then Mon–Sun, trimmed at the end", () => {
  assert.deepEqual([weekOf("2026-11-20").start, weekOf("2026-11-20").end, weekOf("2026-11-20").prev], ["2026-11-14", "2026-11-22", null]);
  assert.deepEqual([weekOf("2026-12-02").start, weekOf("2026-12-02").end], ["2026-11-30", "2026-12-06"]);
  assert.deepEqual([weekOf("2027-03-01").start, weekOf("2027-03-01").end, weekOf("2027-03-01").next], ["2027-01-11", "2027-01-16", null]);
  assert.equal(WEEKS.length, 9);
});
test("prizes add up to the pool", () => {
  assert.deepEqual(prizes(CHALLENGES.short, 180).places, [90, 54, 36]);
  const m = prizes(CHALLENGES.main, 808);
  assert.deepEqual(m.places, [267, 178, 105]);
  assert.equal([...m.places, ...m.weekly].reduce((a, b) => a + b, 0), 808);
});
test("weights", () => assert.deepEqual([counted("ride", 3600), counted("swim", 3600), counted("run", 60)], [1800, 5400, 60]));
test("weekly winners: paid only, one win each, ties wait, confirmed is final", () => {
  const t = () => new Map([["a", 9], ["b", 8], ["c", 8], ["x", 99]]);
  const r = weeklyResults("2026-12-08", t, new Set(["a", "b", "c"]), new Map());
  assert.deepEqual(r.map((w) => [w.winner, w.tied]), [["a", []], [null, ["b", "c"]], [null, ["b", "c"]]]);
  const k = weeklyResults("2026-12-08", t, new Set(["a", "b", "c"]), new Map([["2026-11-23", "b"]]));
  assert.deepEqual(k.map((w) => w.winner), ["a", "b", "c"]);
});
test("repeat weekly wins can be allowed; otherwise earlier winners are barred", () => {
  const t = () => new Map([["a", 9], ["b", 8], ["c", 7]]);
  const run = (repeat: boolean, fixed: [string, string][] = []) => weeklyResults("2026-12-08", t, new Set(["a", "b", "c"]), new Map(fixed), repeat);
  assert.deepEqual(run(true).map((w) => [w.winner, w.barred.size]), [["a", 0], ["a", 0], ["a", 0]]);
  assert.deepEqual(run(false).map((w) => [w.winner, [...w.barred]]), [["a", []], ["b", [["a", 1]]], ["c", [["a", 1], ["b", 2]]]]);
  // A later confirmed week bars nobody from an earlier confirmed one, and two confirmed wins both stand.
  const k = run(false, [["2026-11-14", "a"], ["2026-11-23", "a"]]);
  assert.deepEqual(k.map((w) => [w.winner, [...w.barred.keys()]]), [["a", []], ["a", []], ["b", ["a"]]]);
});
test("the last day counts, the next does not", () => {
  const { start, end } = CHALLENGES.short;
  assert.equal(phaseOf(start, end, "2026-12-19"), "live");
  assert.equal(phaseOf(start, end, "2026-12-20"), "over");
});
test("today flips at midnight IST", () => {
  assert.equal(todayIST(new Date("2026-12-01T18:29:59Z")), "2026-12-01");
  assert.equal(todayIST(new Date("2026-12-01T18:30:00Z")), "2026-12-02");
});
test("ties share a rank", () => {
  const paid = true;
  assert.deepEqual(rank([{ seconds: 5, paid }, { seconds: 9, paid }, { seconds: 9, paid }]).map((r) => r.rank), [1, 1, 3]);
});
test("unpaid athletes hold no position and don't push anyone down", () => {
  const r = rank([{ seconds: 9, paid: true }, { seconds: 10, paid: false }, { seconds: 5, paid: true }, { seconds: 5, paid: false }]);
  assert.deepEqual(r.map((x) => [x.seconds, x.rank, x.wouldBe]), [[10, null, 1], [9, 1, 1], [5, 2, 2], [5, null, 2]]);
  assert.deepEqual([1, 2, 3, 4, 11, 12, 13, 21].map(ordinal), ["1st", "2nd", "3rd", "4th", "11th", "12th", "13th", "21st"]);
});
test("formatting and validation", () => {
  assert.equal(fmtDuration(90061), "25:01:01");
  assert.equal(isDate("2026-02-30"), false);
});

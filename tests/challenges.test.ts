import test from "node:test";
import assert from "node:assert/strict";
import { weekOf, rank, todayIST, isDate, fmtDuration, phaseOf, CHALLENGES } from "../lib/challenges.ts";

test("weeks run Mon–Sun and are trimmed to the season", () => {
  assert.deepEqual([weekOf("2026-11-14").start, weekOf("2026-11-14").end, weekOf("2026-11-14").prev], ["2026-11-14", "2026-11-15", null]);
  assert.deepEqual([weekOf("2026-12-06").start, weekOf("2026-12-06").end], ["2026-11-30", "2026-12-06"]);
  assert.deepEqual([weekOf("2027-03-01").end, weekOf("2027-03-01").next], ["2027-01-16", null]);
  assert.equal(weekOf("2027-01-16").number, weekOf("2027-01-16").total);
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
  assert.deepEqual(rank([{ seconds: 5 }, { seconds: 9 }, { seconds: 9 }]).map((r) => r.rank), [1, 1, 3]);
});
test("formatting and validation", () => {
  assert.equal(fmtDuration(90061), "25:01:01");
  assert.equal(isDate("2026-02-30"), false);
});

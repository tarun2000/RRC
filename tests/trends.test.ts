import test from "node:test";
import assert from "node:assert/strict";
import { buildTrends } from "../lib/trends.ts";
const A = [{ id: "a", name: "A" }, { id: "b", name: "B" }, { id: "c", name: "C" }];
test("leaders, spells, ties, weights and places", () => {
  const t = buildTrends(A, [
    { athleteId: "a", sport: "run", date: "2026-11-15", seconds: 100 },
    { athleteId: "b", sport: "ride", date: "2026-11-16", seconds: 200 },
    { athleteId: "b", sport: "swim", date: "2026-11-17", seconds: 100 },
    { athleteId: "a", sport: "run", date: "2026-11-30", seconds: 999 },
  ], "2026-11-14", "2026-11-18");
  assert.deepEqual(t.spells.map((s) => [s.leaders, s.from, s.to, s.days, s.margin]), [
    [["a"], "2026-11-15", "2026-11-15", 1, 100], [["a", "b"], "2026-11-16", "2026-11-16", 1, 0], [["b"], "2026-11-17", "2026-11-18", 2, 150]]);
  const b = t.series[0];
  assert.deepEqual([b.id, b.cum, b.daysLed, b.streak, b.color], ["b", [0, 0, 100, 250, 250], 3, 2, 1]);
  assert.equal(t.series.find((s) => s.id === "c")!.color, null);
  assert.deepEqual(t.bestDay, { id: "b", date: "2026-11-17", seconds: 150 });
});
test("before the start", () => assert.deepEqual(buildTrends(A, [], "2026-11-14", "2026-11-13").days, []));

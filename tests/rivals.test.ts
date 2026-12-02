import test from "node:test";
import assert from "node:assert/strict";
import { buildDuel, closestPairs } from "../lib/rivals.ts";
import type { Series } from "../lib/trends.ts";
const S = (id: string, cum: number[]) => ({ id, name: id, cum, place: [], color: null, activities: 0, activeDays: 0, streak: 0, longest: 0, daysLed: 0 }) as Series;
const days = ["2026-11-14", "2026-11-15", "2026-11-16", "2026-11-17"];
test("gap, lead changes, days won", () => {
  const d = buildDuel(S("a", [10, 10, 30, 30]), S("b", [0, 20, 30, 70]), days, "2026-12-19", "2026-11-17");
  assert.deepEqual(d.gap, [10, -10, 0, -40]);
  assert.deepEqual(d.changes, [{ day: "2026-11-14", leader: "a" }, { day: "2026-11-15", leader: "b" }]);
  assert.deepEqual([d.daysAhead, d.daysWon], [{ a: 1, b: 2 }, { a: 2, b: 2 }]);
  assert.equal(d.catchUp, null); // b leads and a isn't closing
});
test("catch-up uses the last seven days and respects the deadline", () => {
  const d8 = Array.from({ length: 8 }, (_, i) => `2026-11-${14 + i}`);
  const a = S("a", Array(8).fill(100)), b = S("b", [0, 10, 20, 30, 40, 50, 60, 70]);
  assert.deepEqual(buildDuel(a, b, d8, "2026-11-24", "2026-11-21").catchUp, { chaser: "b", date: "2026-11-24", inTime: true });
  assert.equal(buildDuel(a, b, d8, "2026-11-23", "2026-11-21").catchUp!.inTime, false);
  assert.equal(buildDuel(a, b, d8, "2026-11-21", "2026-11-22").catchUp, null);
});
test("closest pairs skip people with no time", () => {
  const p = closestPairs([S("a", [50]), S("b", [10]), S("c", [45]), S("z", [0])]);
  assert.deepEqual(p.map((x) => [x.leader.id, x.chaser.id, x.gap]), [["a", "c", 5], ["c", "b", 35]]);
});

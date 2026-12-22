import test from "node:test";
import assert from "node:assert/strict";
import { greeting, seasonOf } from "../lib/season.ts";

test("the festive look switches itself on, over and off", () => {
  const on = (d: string) => seasonOf(d, undefined);
  assert.deepEqual(["2026-12-19", "2026-12-23", "2026-12-26", "2026-12-27", "2027-01-03", "2027-01-04"].map(on),
    [null, "christmas", "christmas", "newyear", "newyear", null]);
  assert.equal(seasonOf("2026-12-25", "off"), null);
  assert.equal(seasonOf("2026-06-01", "newyear"), "newyear");
  assert.match(greeting("christmas", "2026-12-25"), /Merry Christmas/);
});

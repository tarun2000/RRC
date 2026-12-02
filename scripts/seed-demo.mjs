// Fills a throwaway database with made-up people. Refuses to touch the real one.
import { createClient } from "@libsql/client";
import { randomUUID } from "node:crypto";
const url = process.env.DATABASE_URL;
if (!url || !/demo/.test(url)) {
  console.error("Set DATABASE_URL to a demo file, e.g. DATABASE_URL=file:./data/demo.db (start the app on it once first).");
  process.exit(1);
}
const c = createClient({ url });
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const names = ["Bakra Bhai", "Aarav", "Meher", "Kabir", "Zoya", "Dev", "Ishaan", "Naina", "Rohan", "Tara"];
const sports = ["run", "run", "run", "ride", "swim", "football"];
for (const [i, name] of names.entries()) {
  const id = randomUUID();
  await c.execute({ sql: "INSERT INTO athletes (id, name, in_short, in_main) VALUES (?,?,?,?)", args: [id, name, i % 4 === 3 ? 0 : 1, 1] });
  if (i === 9) continue;
  for (let d = 0; d < 19; d++) {
    if (rnd() > 0.65 - i * 0.05) continue;
    const date = new Date(Date.parse("2026-11-14") + d * 86400000).toISOString().slice(0, 10);
    const sport = name === "Bakra Bhai" ? "football" : sports[Math.floor(rnd() * 6)];
    await c.execute({ sql: "INSERT INTO activities VALUES (?,?,?,?,?,?,?,?)",
      args: [randomUUID(), id, sport, date, Math.floor(1800 + rnd() * 5400), null, "seed", Date.now() + d] });
  }
}

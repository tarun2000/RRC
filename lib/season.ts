import { todayIST } from "./challenges.ts";

export type Season = "christmas" | "newyear";
/** Both ends included, IST. Outside these dates the site looks as it always does. */
const DATES: [Season, string, string][] = [["christmas", "2026-12-20", "2026-12-26"], ["newyear", "2026-12-27", "2027-01-03"]];

/** RRC_SEASON can force "christmas" or "newyear", or be "off". */
export function seasonOf(today = todayIST(), force = process.env.RRC_SEASON): Season | null {
  if (force === "off") return null;
  if (force === "christmas" || force === "newyear") return force;
  return DATES.find(([, from, to]) => today >= from && today <= to)?.[0] ?? null;
}

const DAILY: Record<string, string> = {
  "2026-12-23": "Two sleeps to Christmas. Plenty of time for a run.",
  "2026-12-24": "Santa is doing the whole world tonight. You can manage 5K.",
  "2026-12-25": "Merry Christmas! Plum cake is fuel. Plum cake is not a sport.",
  "2026-12-26": "Boxing Day. Boxing isn’t on the list either, so go for a run.",
  "2026-12-27": "Nobody knows what day it is this week. Assume it’s a running day.",
  "2026-12-28": "The 2026 version of you still has time for one more.",
  "2026-12-29": "A resolution is a training plan with worse attendance.",
  "2026-12-30": "Two more days of 2026. Legs up or legs out?",
  "2026-12-31": "Last run of 2026. Make it the one you bring up at midnight.",
  "2027-01-01": "Happy New Year! Their resolution starts today. Yours started in November.",
  "2027-01-02": "Day two. This is where most resolutions stop.",
  "2027-01-03": "The gyms are full. The road is free.",
};
export function greeting(season: Season, today = todayIST()) {
  return DAILY[today] ?? (season === "christmas" ? "Laps around the Christmas tree count. Walking them doesn’t." : "Happy New Year! Same track, fresh legs.");
}

/** What the present in the corner says, in turn. */
export const PRESENTS: Record<Season, string[]> = {
  christmas: [
    "You got: one more reason to go for a run.",
    "Santa’s training log: one activity a year. Never misses it, though.",
    "Rudolph asked for a Strava link. We told him the nose isn’t a fitness tracker.",
    "The elves checked the times twice. Walking is still on the naughty list.",
    "It’s socks. It’s always socks. At least they’re running socks.",
    "Tap an empty bit of the track. Go on.",
    "That’s every present. Now you’re just avoiding your run.",
  ],
  newyear: [
    "Your 2027 fortune: someone will pass you. It will be on a Sunday.",
    "Resolution generator says: fewer excuses, more kilometres.",
    "2026 called. It wants its rest days back.",
    "Tap the night sky. We bought fireworks with imaginary pool money.",
    "Midnight snacks do not count as interval training.",
    "New year, same rule: walking still isn’t a sport.",
    "That’s all of them. The road is right outside.",
  ],
};

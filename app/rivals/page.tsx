import Link from "next/link";
import { Nav } from "@/components/BoardPage";
import { GapChart } from "@/components/GapChart";
import { RivalPicker } from "@/components/RivalPicker";
import { getBoard, listActivities } from "@/lib/data";
import { CHALLENGES, SPORTS, SPORT_LABEL, addDays, clampDate, counted, fmtDate, fmtDuration, todayIST } from "@/lib/challenges";
import { RIVAL_COLORS, buildDuel, closestPairs, recentGain } from "@/lib/rivals";
import { buildTrends } from "@/lib/trends";

export const metadata = { title: "Rivals" };
const days = (n: number) => `${n} ${n === 1 ? "day" : "days"}`;

export default async function Page({ searchParams }: { searchParams: Promise<{ board?: string; a?: string; b?: string }> }) {
  const q = await searchParams;
  const today = todayIST();
  const board = q.board === "main" || q.board === "short" ? q.board : today <= CHALLENGES.short.end ? "short" : "main";
  const c = CHALLENGES[board];
  const last = clampDate(today, addDays(c.start, -1), c.end);
  const [everyone, acts] = await Promise.all([getBoard(board, c.start, c.end), listActivities({ start: c.start, end: c.end, board, limit: 100000 })]);
  const rows = everyone.filter((r) => r.entered);
  const t = buildTrends(rows, acts, c.start, last);
  const pairs = closestPairs(t.series);
  const find = (id?: string) => t.series.find((s) => s.id === id);
  const missing = [q.a, q.b].some((id) => id && !find(id));
  const asked = find(q.a) && find(q.b) && q.a !== q.b;
  const a = asked ? find(q.a)! : find(q.a) ?? t.series[0];
  // With only one name to go on, pick whoever is nearest to them on the board.
  const near = pairs.find((p) => p.leader.id === a?.id || p.chaser.id === a?.id);
  const b = asked ? find(q.b)! : near ? (near.leader.id === a.id ? near.chaser : near.leader) : t.series.find((s) => s.id !== a?.id);
  const ready = a && b && t.days.length > 0;
  const duel = ready ? buildDuel(a, b, t.days, c.end, today) : null;
  const gap = duel?.gap.at(-1) ?? 0;
  const keep = ready ? `&a=${a.id}&b=${b.id}` : "";

  const name = (s: "a" | "b") => (s === "a" ? a! : b!).name;
  const shift = duel ? (gap >= 0 ? duel.recent.b - duel.recent.a : duel.recent.a - duel.recent.b) : 0;
  const before = duel ? duel.gap[t.days.length - 1 - duel.recent.days] ?? 0 : 0;
  const ahead = gap >= 0 ? "a" : "b", behind = gap >= 0 ? "b" : "a";
  const story = !duel ? "" : today > c.end
    ? (gap === 0 ? "They finished level." : `${name(ahead)} finished ahead.`)
    : gap === 0 ? "Dead level. The next activity decides it."
    : Math.sign(before) === -Math.sign(gap) ? `${name(ahead)} was ${fmtDuration(Math.abs(before))} behind ${days(duel.recent.days)} ago and has turned it around.`
    : shift > 0 ? `${name(behind)} took ${fmtDuration(shift)} off the gap in the last ${days(duel.recent.days)}.`
    : shift < 0 ? `${name(ahead)} pulled ${fmtDuration(-shift)} further away in the last ${days(duel.recent.days)}.`
    : `The gap hasn’t moved in the last ${days(duel.recent.days)}.`;
  const forecast = duel?.catchUp && (duel.catchUp.inTime
    ? `At that pace, ${name(duel.catchUp.chaser)} catches up on ${fmtDate(duel.catchUp.date)}.`
    : `At that pace, ${name(duel.catchUp.chaser)} runs out of time before ${fmtDate(c.end)}.`);
  const sport = (id: string, s: (typeof SPORTS)[number]) =>
    Math.round(acts.filter((x) => x.athleteId === id && x.sport === s).reduce((n, x) => n + counted(x.sport, x.seconds), 0));
  const tape: [string, number, number, (n: number) => string][] = !duel ? [] : [
    ["Counted time", a!.cum.at(-1)!, b!.cum.at(-1)!, fmtDuration],
    [`Last ${days(duel.recent.days)}`, duel.recent.a, duel.recent.b, fmtDuration],
    ["Days ahead of the other", duel.daysAhead.a, duel.daysAhead.b, String],
    ["Days they did more", duel.daysWon.a, duel.daysWon.b, String],
    ["Activities", a!.activities, b!.activities, String],
    ["Active days", a!.activeDays, b!.activeDays, String],
    ["Longest streak", a!.streak, b!.streak, days],
    ["Longest activity", a!.longest, b!.longest, fmtDuration],
    ...SPORTS.map((s): [string, number, number, (n: number) => string] => [`${SPORT_LABEL[s]}, counted`, sport(a!.id, s), sport(b!.id, s), fmtDuration]).filter((r) => r[1] || r[2]),
  ];

  return (
    <main className="board plain" data-board={board}>
      <Nav active="rivals" />
      <div className="title">
        <h1>Rivals</h1>
        <nav className="pills" aria-label="Choose a challenge">
          {([["short", "TSW25K"], ["main", "Mumbai Marathon"]] as const).map(([id, label]) => (
            <Link key={id} href={`/rivals?board=${id}${keep}`} aria-current={board === id ? "page" : undefined}>{label}</Link>
          ))}
        </nav>
        {missing && <p className="brief">Not everyone you picked is in this challenge, so here’s a match from this board.</p>}
        {ready && (
          <>
            <RivalPicker board={board} a={a.id} b={b.id} athletes={[...t.series].sort((x, y) => x.name.localeCompare(y.name)).map(({ id, name }) => ({ id, name }))} />
            <p className="verdict"><strong>{gap === 0 ? "Level" : fmtDuration(Math.abs(gap))}</strong>{gap !== 0 && <span>{name(ahead)} leads</span>}</p>
            <p className="brief">{story} {forecast}</p>
          </>
        )}
      </div>
      <div className="sheet">
        {!ready || !duel ? <p>Rivalries start once two athletes are on this board and the challenge is under way.</p> : (
          <>
            <section>
              <h2>The gap</h2>
              <p>Difference in counted time at the end of each day. The line crosses the middle when the lead changes hands.</p>
              <GapChart key={a.id + b.id + board} days={t.days} gap={duel.gap} names={[a.name, b.name]} />
            </section>
            <section>
              <h2>Who led when</h2>
              {duel.changes.length === 0 ? <p>Neither has been ahead yet.</p> : (
                <ol className="spells">
                  {[...duel.changes].reverse().map((ch) => (
                    <li key={ch.day}><i style={{ background: RIVAL_COLORS[ch.leader === "a" ? 0 : 1] }} /><span>{fmtDate(ch.day)}</span><b>{name(ch.leader)}</b><span>{ch === duel.changes[0] ? "led first" : "took the lead"}</span></li>
                  ))}
                </ol>
              )}
            </section>
            <section>
              <h2>Side by side</h2>
              <table className="tape">
                <thead><tr><th scope="col"><i style={{ background: RIVAL_COLORS[0] }} />{a.name}</th><td /><th scope="col"><i style={{ background: RIVAL_COLORS[1] }} />{b.name}</th></tr></thead>
                <tbody>{tape.map(([label, x, y, f]) => (
                  <tr key={label}><td className={x > y ? "up" : undefined}>{f(x)}</td><th scope="row">{label}</th><td className={y > x ? "up" : undefined}>{f(y)}</td></tr>
                ))}</tbody>
              </table>
              <details>
                <summary>Daily gap as a table</summary>
                <div className="scroll" tabIndex={0} role="region" aria-label="Daily gap">
                  <table>
                    <thead><tr><th className="l">Day</th><th>{a.name}</th><th>{b.name}</th><th>Gap</th></tr></thead>
                    <tbody>{t.days.map((d, i) => <tr key={d}><th className="l" scope="row">{fmtDate(d)}</th><td>{fmtDuration(a.cum[i])}</td><td>{fmtDuration(b.cum[i])}</td><td>{fmtDuration(Math.abs(duel.gap[i]))}</td></tr>)}</tbody>
                  </table>
                </div>
              </details>
            </section>
            <section>
              <h2>Closest battles</h2>
              <p>Neighbours on the {c.name} board, tightest first.</p>
              <ul className="battles">
                {pairs.slice(0, 6).map((p) => (
                  <li key={p.leader.id + p.chaser.id}>
                    <Link href={`/rivals?board=${board}&a=${p.leader.id}&b=${p.chaser.id}`}>{p.leader.name} and {p.chaser.name}</Link>
                    <b>{fmtDuration(p.gap)}</b>
                    <span>{recentGain(p.leader) === 0 && recentGain(p.chaser) === 0 ? "both gone quiet" : p.closing > 0 ? "closing" : p.closing < 0 ? "pulling apart" : "holding"}</span>
                  </li>
                ))}
              </ul>
            </section>
          </>
        )}
      </div>
    </main>
  );
}

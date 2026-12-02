import Link from "next/link";
import { Nav } from "@/components/BoardPage";
import { TrendCharts } from "@/components/TrendCharts";
import { getBoard, listActivities } from "@/lib/data";
import { CHALLENGES, addDays, clampDate, fmtDate, fmtDuration, isDate, todayIST, weekOf, type BoardId } from "@/lib/challenges";
import { COLORS, buildTrends } from "@/lib/trends";

export const metadata = { title: "Stats" };
const TABS: [BoardId, string][] = [["main", "Mumbai Marathon"], ["short", "TSW25K"], ["weekly", "Weekly"]];

export default async function Page({ searchParams }: { searchParams: Promise<{ board?: string; week?: string | string[] }> }) {
  const q = await searchParams;
  const board: BoardId = q.board === "short" || q.board === "weekly" ? q.board : "main";
  const today = todayIST();
  const week = weekOf(typeof q.week === "string" && isDate(q.week) ? q.week : today);
  const c = board === "weekly" ? null : CHALLENGES[board];
  const { start, end } = c ?? week;
  const last = clampDate(today, addDays(start, -1), end);
  const [everyone, acts] = await Promise.all([getBoard(board, start, end), listActivities({ start, end, board, limit: 100000 })]);
  // Same people who hold positions on the leaderboard, so places agree.
  const rows = everyone.filter((r) => r.paid);
  const t = buildTrends(rows, acts, start, last);
  const name = new Map(rows.map((r) => [r.id, r.name]));
  const who = (ids: string[]) => ids.map((i) => name.get(i)).join(" and ");
  const color = (ids: string[]) => {
    const s = ids.length === 1 ? t.series.find((x) => x.id === ids[0]) : undefined;
    return s?.color == null ? "#8a939e" : COLORS[s.color];
  };
  const longest = [...t.spells].sort((a, b) => b.days - a.days)[0];
  const current = t.spells.at(-1);
  const lead = [...t.spells].reverse();

  return (
    <main className="board plain" data-board={board}>
      <Nav active="stats" />
      <div className="title">
        <h1>{c ? `${c.name} stats` : `Week ${week.number} stats`}</h1>
        <nav className="pills" aria-label="Choose a board">
          {TABS.map(([id, label]) => <Link key={id} href={`/stats?board=${id}`} aria-current={board === id ? "page" : undefined}>{label}</Link>)}
        </nav>
        {!c && (
          <p className="weeks">
            {week.prev ? <Link href={`/stats?board=weekly&week=${week.prev}`}>Previous week</Link> : <span>Previous week</span>}
            {week.next && week.next <= today ? <Link href={`/stats?board=weekly&week=${week.next}`}>Next week</Link> : <span>Next week</span>}
          </p>
        )}
        {current && (
          <dl className="stats">
            <div><dd>{who(current.leaders)}</dd><dt>{current.leaders.length > 1 ? "level at the front" : `in front by ${fmtDuration(current.margin)}`}</dt></div>
            <div><dd>{t.spells.length - 1}</dd><dt>{t.spells.length === 2 ? "lead change" : "lead changes"}</dt></div>
            <div><dd>{longest.days} {longest.days === 1 ? "day" : "days"}</dd><dt>longest lead, {who(longest.leaders)}</dt></div>
            {t.bestDay && <div><dd>{fmtDuration(t.bestDay.seconds)}</dd><dt>biggest day, {name.get(t.bestDay.id)} on {fmtDate(t.bestDay.date)}</dt></div>}
          </dl>
        )}
      </div>
      <div className="sheet">
        {!current ? <p>Nothing logged yet. The charts start with the first activity.</p> : (
          <>
            <section>
              <h2>Who led when</h2>
              <p>Based on totals at the end of each day. {start < t.spells[0].from && `No one had logged time before ${fmtDate(t.spells[0].from)}.`}</p>
              <div className="leadbar" aria-hidden="true">
                {t.spells.map((s) => <span key={s.from} title={`${who(s.leaders)}: ${fmtDate(s.from)} to ${fmtDate(s.to)}`} style={{ flexGrow: s.days, background: color(s.leaders) }} />)}
              </div>
              <div className="leadends" aria-hidden="true"><span>{fmtDate(t.spells[0].from)}</span><span>{fmtDate(last)}</span></div>
              <ol className="spells">
                {lead.map((s, i) => (
                  <li key={s.from}>
                    <i style={{ background: color(s.leaders) }} />
                    <span>{s.from === s.to ? fmtDate(s.from) : `${fmtDate(s.from)} to ${fmtDate(s.to)}`}</span>
                    <b>{who(s.leaders)}</b>
                    <span>{s.days} {s.days === 1 ? "day" : "days"}, {s.leaders.length > 1 ? "tied" : `${fmtDuration(s.margin)} clear ${i === 0 ? "now" : "by the end"}`}</span>
                  </li>
                ))}
              </ol>
            </section>
            <TrendCharts key={`${board}${start}`} days={t.days} series={t.series} />
            <section>
              <h2>Athlete by athlete</h2>
              <div className="scroll" tabIndex={0} role="region" aria-label="Athlete stats">
                <table>
                  <thead><tr><th>Place</th><th className="l">Athlete</th><th>Counted time</th><th>Days in front</th><th>Activities</th><th>Active days</th><th>Longest streak</th><th>Longest activity</th></tr></thead>
                  <tbody>{t.series.map((s) => (
                    <tr key={s.id}><td>{s.place.at(-1)}</td><th className="l" scope="row"><Link href={`/athlete/${s.id}`}>{s.name}</Link></th><td>{fmtDuration(s.cum.at(-1)!)}</td><td>{s.daysLed}</td><td>{s.activities}</td><td>{s.activeDays}</td><td>{s.streak} {s.streak === 1 ? "day" : "days"}</td><td>{fmtDuration(s.longest)}</td></tr>
                  ))}</tbody>
                </table>
              </div>
              <details>
                <summary>Daily totals as a table</summary>
                <div className="scroll" tabIndex={0} role="region" aria-label="Daily totals">
                  <table>
                    <thead><tr><th className="l">Day</th>{t.series.map((s) => <th key={s.id}>{s.name}</th>)}</tr></thead>
                    <tbody>{t.days.map((d, i) => <tr key={d}><th className="l" scope="row">{fmtDate(d)}</th>{t.series.map((s) => <td key={s.id}>{fmtDuration(s.cum[i])}</td>)}</tr>)}</tbody>
                  </table>
                </div>
              </details>
            </section>
          </>
        )}
      </div>
    </main>
  );
}

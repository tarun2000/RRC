import Link from "next/link";
import { Crown } from "./Crown";
import { Logo } from "./Logo";
import { greeting, seasonOf } from "@/lib/season";
import { Track } from "./Track";
import { getBoard, getRepeatWins, getSplits, getWeeklyResults, listActivities } from "@/lib/data";
import {
  CHALLENGES, GRACE_DAYS, SEASON_START, WEIGHT, addDays, counted, prizes, SPORT_LABEL, daysBetween, fmtDate, fmtDuration, isDate, phaseOf,
  todayIST, weekOf, type BoardId,
} from "@/lib/challenges";

const TABS = [["weekly", "/weekly", "Weekly"], ["short", "/short", "TSW25K"], ["main", "/", "Mumbai Marathon"], ["stats", "/stats", "Stats"], ["rivals", "/rivals", "Rivals"], ["winnings", "/winnings", "Winnings"]] as const;

export function Nav({ active }: { active?: BoardId | "stats" | "rivals" | "winnings" }) {
  return (
    <header className="nav">
      <Link href="/" aria-label="RRC home"><Logo /></Link>
      <nav aria-label="Leaderboards">
        {TABS.map(([id, href, label]) => (
          <Link key={id} href={href} aria-current={active === id ? "page" : undefined}>{id === "main" ? <>Mumbai<span className="wide-only"> Marathon</span></> : label}</Link>
        ))}
      </nav>
    </header>
  );
}

export async function BoardPage({ board, week: weekParam }: { board: BoardId; week?: string }) {
  const today = todayIST();
  const season = seasonOf();
  const week = weekOf(weekParam && isDate(weekParam) ? weekParam : today);
  const c = board === "weekly" ? null : CHALLENGES[board];
  const { start, end } = c ?? week;
  const phase = phaseOf(start, end, today);
  const [rows, recent, weekly, mainRows, splits, repeat] = await Promise.all([
    getBoard(board, start, end), listActivities({ start, end, limit: 12 }),
    board === "weekly" ? getWeeklyResults() : null, board === "weekly" ? getBoard("main", SEASON_START, SEASON_START) : null, getSplits(), getRepeatWins(),
  ]);
  const entrants = rows.filter((r) => r.entered);
  const started = rows.filter((r) => r.seconds > 0);
  const winners = started.filter((r) => r.rank === 1);
  const pool = c ? c.fee * rows.filter((r) => r.paid).length : 0;
  const prize = c && prizes(splits[c.id], pool);
  const weekPrize = mainRows ? prizes(splits.main, CHALLENGES.main.fee * mainRows.filter((r) => r.paid).length).weekly : [];
  const settled = phase === "over" && (!c || today > addDays(end, GRACE_DAYS));
  const result = weekly?.results.find((r) => r.start === start);
  // Challenges crown whoever is first right now; weeks crown the winner once the week is over.
  const crowned = c ? winners.map((w) => w.id) : result?.winner ? [result.winner] : [];
  const total = entrants.reduce((s, r) => s + r.seconds, 0);
  const left = phase === "upcoming" ? daysBetween(today, start) : daysBetween(today, end) + 1;

  return (
    <main className="board" data-board={board}>
      <Track season={season} chase={!!c} key={`${board}-${start}`} rows={rows} winners={crowned} crown={c && !settled ? "Leader" : "Winner"}>
        <Nav active={board} />
        <div className="title">
          {season && <p className="cheer">{greeting(season)}</p>}
          <h1>{c ? c.name : `Week ${week.number} of ${week.total}`}</h1>
          <p className="brief">
            {c && settled && winners.length > 0 && (
              <strong>{winners.map((w) => w.name).join(" and ")} {winners.length > 1 ? "tied for first. " : "won. "}</strong>
            )}
            {result?.winner && <strong>{weekly!.name.get(result.winner) ?? "Unknown"} {result.confirmed ? "won the week. " : "is in line for the weekly prize. "}</strong>}
            {result && result.tied.length > 0 && <strong>Tied at the top. The admin decides. </strong>}
            {c
              ? phase === "over" ? (settled ? `Closed on ${fmtDate(end)}.` : `Ended ${fmtDate(end)}. Late entries are still being added until ${fmtDate(addDays(end, GRACE_DAYS))}.`)
                : `Most counted activity time by ${fmtDate(end)} wins. The ${c.race} is the next day.`
              : `${fmtDate(start, true)} to ${fmtDate(end, true)}. The most time by a paid main entrant${weekly!.repeat ? "" : " who hasn’t won a week yet"} takes ₹${weekPrize[week.number - 1] ?? 0}.`}
          </p>
          <dl className="stats">
            <div>
              <dd>{phase === "over" ? "Done" : left}</dd>
              <dt>{phase === "over" ? `ended ${fmtDate(end)}` : `${left === 1 ? "day" : "days"} ${phase === "upcoming" ? "to go" : "left"}`}</dt>
            </div>
            {c && <div><dd>₹{pool.toLocaleString("en-IN")}</dd><dt>pool, {rows.filter((r) => r.paid).length} paid</dt></div>}
            <div><dd>{c ? entrants.length : `${started.length}/${rows.length}`}</dd><dt>{c ? "entered" : "have moved"}</dt></div>
            <div><dd>{Math.floor(total / 3600)}h</dd><dt>logged together</dt></div>
          </dl>
          {c && <p className="weeks"><Link href={`/stats?board=${board}`}>See who led when</Link></p>}
          {!c && (
            <p className="weeks">
              {week.prev ? <Link href={`/weekly?week=${week.prev}`}>Previous week</Link> : <span>Previous week</span>}
              {week.next && week.next <= today
                ? <Link href={`/weekly?week=${week.next}`}>Next week</Link> : <span>Next week</span>}
              <Link href={`/stats?board=weekly&week=${start}`}>See who led when</Link>
            </p>
          )}
        </div>
      </Track>

      <div className="below">
        {prize && (
          <section className="wide">
            <h2>Prizes so far</h2>
            <dl className="stats">
              {prize.places.map((p, i) => <div key={i}><dd>₹{p}</dd><dt>{["first", "second", "third"][i]} place</dt></div>)}
              {prize.weekly.length > 0 && <div><dd>₹{prize.weekly.reduce((a, b) => a + b, 0)}</dd><dt>across {prize.weekly.length} weekly wins</dt></div>}
            </dl>
            <p className="weeks"><Link href="/winnings">See who has won what</Link></p>
          </section>
        )}
        {weekly && weekly.results.length > 0 && (
          <section className="wide">
            <h2>Weekly winners</h2>
            <ul className="weeklist">
              {weekly.results.map((r) => (
                <li key={r.start}>
                  <Link href={`/weekly?week=${r.start}`}>{fmtDate(r.start)} to {fmtDate(r.end)}</Link>
                  <span><b>{r.winner ? weekly.name.get(r.winner) ?? "Unknown" : r.tied.length ? `Tied: ${r.tied.map((t) => weekly.name.get(t)).join(", ")}` : "No eligible winner"}{r.winner && <Crown />}</b>{r.winner && !r.confirmed && <small> not confirmed yet</small>}</span>
                  <b>₹{weekPrize[r.number - 1] ?? 0}</b>
                </li>
              ))}
            </ul>
          </section>
        )}
        <section>
          <h2>Latest activities</h2>
          {recent.length === 0 ? <p>{rows.length ? "Nothing logged yet. First one out takes the lead." : "No athletes have been added to this board yet."}</p> : (
            <ul className="log">
              {recent.map((a) => (
                <li key={a.id}>
                  <span className="d">{fmtDate(a.date, true)}</span>
                  <Link href={`/athlete/${a.athleteId}`}>{a.athlete}</Link>
                  <span className="s">{SPORT_LABEL[a.sport]}{WEIGHT[a.sport] !== 100 && ` (counts ${fmtDuration(Math.round(counted(a.sport, a.seconds)))})`}</span>
                  <b>{fmtDuration(a.seconds)}</b>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="rules">
          <h2>The rules</h2>
          <p>The most counted time wins. Not distance, not pace. Train longer and smarter, not harder.</p>
          <dl>
            <dt>Counts</dt><dd>Running and football at 100%, swimming at 150%, cycling at 50% (Bakra bhai, you’re officially included).</dd>
            <dt>Doesn’t</dt><dd>Walking. Don’t even ask.</dd>
            <dt>To be counted</dt><dd>Share your Strava activity in the WhatsApp group. An admin adds it here.</dd>
            <dt>Short challenge</dt><dd>₹20 in. {fmtDate(CHALLENGES.short.start)} to {fmtDate(CHALLENGES.short.end)}. The top three split the pool {splits.short.shares.join(" / ")}%.</dd>
            <dt>Main challenge</dt><dd>₹101 in. {fmtDate(CHALLENGES.main.start)} to {fmtDate(CHALLENGES.main.end)}. The top three get {splits.main.shares.join(" / ")}% and {splits.main.weeklyShare}% goes to weekly winners.</dd>
            <dt>Weekly prize</dt><dd>{repeat ? "For paid main entrants. The same person can win more than one week." : "For paid main entrants. One win each, so the next best takes it if the leader has already won."}</dd>
            <dt>Deadline</dt><dd>Send your activity by 23:59 IST on the last day. Admins can add it for {GRACE_DAYS * 24} hours after that. Admins decide ties.</dd>
          </dl>
          <p>No excuses, no disappearing acts, and no suddenly discovering injuries on leaderboard update day.</p>
        </section>
      </div>
      <footer className="foot"><span>RRC, the long game</span><Link href="/admin">Admin</Link></footer>
    </main>
  );
}

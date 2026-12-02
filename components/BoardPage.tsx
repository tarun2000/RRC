import Link from "next/link";
import { Logo } from "./Logo";
import { Track } from "./Track";
import { currentMember } from "@/lib/auth";
import { googleEnabled } from "@/lib/google";
import { getBoard, listActivities } from "@/lib/data";
import {
  CHALLENGES, SEASON_START, SPORT_LABEL, clampDate, daysBetween, fmtDate, fmtDuration, isDate, phaseOf,
  todayIST, weekOf, type BoardId,
} from "@/lib/challenges";

const TABS = [["weekly", "/weekly", "Weekly"], ["short", "/short", "TSW25K"], ["main", "/", "Mumbai Marathon"]] as const;

export function Nav({ active }: { active?: BoardId }) {
  return (
    <header className="nav">
      <Link href="/" aria-label="RRC home"><Logo /></Link>
      <nav aria-label="Leaderboards">
        {TABS.map(([id, href, label]) => (
          <Link key={id} href={href} aria-current={active === id ? "page" : undefined}>{label}</Link>
        ))}
      </nav>
    </header>
  );
}

export async function BoardPage({ board, week: weekParam }: { board: BoardId; week?: string }) {
  const today = todayIST();
  const week = weekOf(weekParam && isDate(weekParam) ? weekParam : today);
  const c = board === "weekly" ? null : CHALLENGES[board];
  const { start, end } = c ?? week;
  const phase = phaseOf(start, end, today);
  const [rows, recent, me] = await Promise.all([
    getBoard(board, start, end), listActivities({ start, end, board, limit: 12 }), currentMember(),
  ]);
  const started = rows.filter((r) => r.seconds > 0);
  const winners = started.filter((r) => r.rank === 1);
  const total = rows.reduce((s, r) => s + r.seconds, 0);
  const mine = me?.athleteId ? rows.find((r) => r.id === me.athleteId) : undefined;
  const left = phase === "upcoming" ? daysBetween(today, start) : daysBetween(today, end) + 1;

  return (
    <main className="board" data-board={board}>
      <Track key={`${board}-${start}`} rows={rows} me={me?.athleteId ?? undefined}>
        <Nav active={board} />
        <div className="title">
          <h1>{c ? c.name : `Week ${week.number} of ${week.total}`}</h1>
          <p className="brief">
            {phase === "over" && winners.length > 0 && (
              <strong>{winners.map((w) => w.name).join(" and ")} {c ? (winners.length > 1 ? "tied for the win. " : "won the pool. ") : "took the week. "}</strong>
            )}
            {c
              ? phase === "over" ? `Closed on ${fmtDate(end)}.`
                : `Most activity time by ${fmtDate(end)} takes the whole pool. The ${c.race} is the next day.`
              : `${fmtDate(start, true)} to ${fmtDate(end, true)}. The clock goes back to zero every Monday.`}
          </p>
          <dl className="stats">
            <div>
              <dd>{phase === "over" ? "Done" : left}</dd>
              <dt>{phase === "over" ? `ended ${fmtDate(end)}` : `${left === 1 ? "day" : "days"} ${phase === "upcoming" ? "to go" : "left"}`}</dt>
            </div>
            {c && <div><dd>₹{(c.fee * rows.length).toLocaleString("en-IN")}</dd><dt>pool, ₹{c.fee} each</dt></div>}
            <div><dd>{c ? rows.length : `${started.length}/${rows.length}`}</dd><dt>{c ? "entered" : "have moved"}</dt></div>
            <div><dd>{Math.floor(total / 3600)}h</dd><dt>logged together</dt></div>
          </dl>
          {googleEnabled() && (
            <p className="weeks"><Link href="/me">{mine ? `You’re in place ${mine.rank}` : me?.athleteId ? "You’re not on this board" : me ? "Your sign-up" : "Sign in as an athlete"}</Link></p>
          )}
          {!c && (
            <p className="weeks">
              {week.prev ? <Link href={`/weekly?week=${week.prev}`}>Previous week</Link> : <span>Previous week</span>}
              {week.next && week.next <= clampDate(today, SEASON_START, "9999-12-31")
                ? <Link href={`/weekly?week=${week.next}`}>Next week</Link> : <span>Next week</span>}
            </p>
          )}
        </div>
      </Track>

      <div className="below">
        <section>
          <h2>Latest activities</h2>
          {recent.length === 0 ? <p>{rows.length ? "Nothing logged yet. First one out takes the lead." : "No athletes have been added to this board yet."}</p> : (
            <ul className="log">
              {recent.map((a) => (
                <li key={a.id}>
                  <span className="d">{fmtDate(a.date, true)}</span>
                  <Link href={`/athlete/${a.athleteId}`}>{a.athlete}</Link>
                  <span className="s">{SPORT_LABEL[a.sport]}</span>
                  <b>{fmtDuration(a.seconds)}</b>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="rules">
          <h2>The rules</h2>
          <p>The most total activity time wins. Not distance, not pace. Train longer and smarter, not harder.</p>
          <dl>
            <dt>Counts</dt><dd>Running, swimming, cycling and football (Bakra bhai, you’re officially included).</dd>
            <dt>Doesn’t</dt><dd>Walking. Don’t even ask.</dd>
            <dt>To be counted</dt><dd>Share your Strava activity in the WhatsApp group. An admin adds it here.</dd>
            <dt>Short challenge</dt><dd>₹20 in. {fmtDate(CHALLENGES.short.start)} to {fmtDate(CHALLENGES.short.end)}.</dd>
            <dt>Main challenge</dt><dd>₹101 in. {fmtDate(CHALLENGES.main.start)} to {fmtDate(CHALLENGES.main.end)}.</dd>
          </dl>
          <p>No excuses, no disappearing acts, and no suddenly discovering injuries on leaderboard update day.</p>
        </section>
      </div>
      <footer className="foot"><span>RRC, the long game</span><Link href="/admin">Admin</Link></footer>
    </main>
  );
}

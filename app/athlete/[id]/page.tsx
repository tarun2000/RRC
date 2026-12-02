import Link from "next/link";
import { notFound } from "next/navigation";
import { Nav } from "@/components/BoardPage";
import { Avatar } from "@/components/Avatar";
import { listActivities, listAthletes } from "@/lib/data";
import { CHALLENGES, WEIGHT, counted, SEASON_END, SEASON_START, SPORTS, SPORT_LABEL, fmtDate, fmtDuration, todayIST, weekOf } from "@/lib/challenges";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const athlete = (await listAthletes()).find((a) => a.id === id);
  if (!athlete) notFound();
  const acts = await listActivities({ athleteId: id, start: SEASON_START, end: SEASON_END });
  const sum = (l: typeof acts) => Math.round(l.reduce((s, a) => s + counted(a.sport, a.seconds), 0));
  const within = (s: string, e: string) => fmtDuration(sum(acts.filter((a) => a.date >= s && a.date <= e)));
  const wk = weekOf(todayIST());
  return (
    <main className="board plain" data-board="main">
      <Nav />
      <div className="title">
        {athlete.photo && <Avatar name={athlete.name} photo={athlete.photo} />}
        <h1>{athlete.name}</h1>
        <dl className="stats">
          <div><dd>{within(wk.start, wk.end)}</dd><dt>this week</dt></div>
          <div><dd>{athlete.inShort ? within(CHALLENGES.short.start, CHALLENGES.short.end) : "Not in"}</dd><dt>TSW25K</dt></div>
          <div><dd>{athlete.inMain ? within(SEASON_START, SEASON_END) : "Not in"}</dd><dt>Mumbai Marathon</dt></div>
        </dl>
        {(athlete.inShort || athlete.inMain) && <p className="weeks"><Link href={`/rivals?board=${athlete.inShort && todayIST() <= CHALLENGES.short.end || !athlete.inMain ? "short" : "main"}&a=${id}`}>Compare with a rival</Link></p>}
      </div>
      <div className="below">
        <section>
          <h2>Every activity</h2>
          {acts.length === 0 ? <p>Nothing logged yet.</p> : (
            <ul className="log">
              {acts.map((a) => (
                <li key={a.id}>
                  <span className="d">{fmtDate(a.date, true)}</span>
                  <span>{SPORT_LABEL[a.sport]}{WEIGHT[a.sport] !== 100 && `, counts as ${fmtDuration(Math.round(counted(a.sport, a.seconds)))}`}</span>
                  <span className="s">{a.link && <a href={a.link} target="_blank" rel="noopener noreferrer">Strava</a>}</span>
                  <b>{fmtDuration(a.seconds)}</b>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="rules">
          <h2>Counted time by sport</h2>
          <dl>
            {SPORTS.map((s) => [
              <dt key={s}>{SPORT_LABEL[s]}</dt>,
              <dd key={s + "v"}>{fmtDuration(sum(acts.filter((a) => a.sport === s)))}</dd>,
            ])}
          </dl>
        </section>
      </div>
    </main>
  );
}

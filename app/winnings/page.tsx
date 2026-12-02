import Link from "next/link";
import { Avatar } from "@/components/Avatar";
import { Nav } from "@/components/BoardPage";
import { getBoard, getSplits, getWeeklyResults } from "@/lib/data";
import { CHALLENGES, GRACE_DAYS, SEASON_START, addDays, fmtDate, todayIST, weekOf } from "@/lib/challenges";
import { winnings } from "@/lib/winnings";

export const metadata = { title: "Winnings" };
export const dynamic = "force-dynamic"; // standings change whenever an admin saves something and at midnight IST
const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;

export default async function Page() {
  const today = todayIST();
  const { short, main } = CHALLENGES;
  const week = weekOf(today);
  const [shortRows, mainRows, weekly, splits] = await Promise.all([
    getBoard("short", short.start, short.end), getBoard("main", main.start, main.end),
    getWeeklyResults(today < SEASON_START ? today : addDays(week.end, 1)), getSplits(),
  ]);
  const w = winnings(today, { short: shortRows, main: mainRows }, weekly.results, splits);
  const athlete = new Map(mainRows.map((r) => [r.id, r]));
  const most = Math.max(1, ...w.people.map((p) => p.banked + p.inPlay));
  const without = mainRows.filter((r) => !w.people.some((p) => p.id === r.id)).map((r) => r.name).sort();
  const weeksLeft = week.total - weekly.results.length;

  return (
    <main className="board plain" data-board="main">
      <Nav active="winnings" />
      <div className="title">
        <h1>Winnings</h1>
        <p className="brief">Who has money in the bank, and who is only holding it for now.</p>
        <dl className="stats">
          <div><dd>{inr(w.banked)}</dd><dt>banked</dt></div>
          <div><dd>{inr(w.inPlay)}</dd><dt>in play</dt></div>
          <div><dd>{inr(w.open)}</dd><dt>{weeksLeft > 0 ? `for ${weeksLeft} ${weeksLeft === 1 ? "week" : "weeks"} to come` : "unclaimed"}</dt></div>
          <div><dd>{inr(w.pool)}</dd><dt>both pools</dt></div>
        </dl>
      </div>
      <div className="sheet">
        <section>
          <h2>Who holds what</h2>
          <p className="words">Banked is won and confirmed. In play is what someone would take if everything stopped right now, so it moves whenever the standings do.</p>
          {w.people.length === 0 ? <p>Nobody holds any money yet. It starts with the first activity by someone who has paid.</p> : (
            <ul className="ledger">
              <li className="head" aria-hidden="true">
                <span /><span />
                <span className="cash"><i className="key" />Banked</span>
                <span className="cash"><i className="key soft" />In play</span>
              </li>
              {w.people.map((p) => {
                const a = athlete.get(p.id);
                const name = a?.name ?? weekly.name.get(p.id) ?? "Unknown";
                return (
                  <li key={p.id}>
                    <Avatar name={name} photo={a?.photo ?? null} />
                    <span className="who"><b><Link href={`/athlete/${p.id}`}>{name}</Link></b></span>
                    <span className="cash"><b className={p.banked ? undefined : "nil"}>{inr(p.banked)}</b><small><i className="key" />Banked</small></span>
                    <span className="cash"><b className={p.inPlay ? undefined : "nil"}>{inr(p.inPlay)}</b><small><i className="key soft" />In play</small></span>
                    <span className="moneybar" aria-hidden="true">
                      {p.banked > 0 && <i style={{ width: `${(p.banked / most) * 100}%` }} />}
                      {p.inPlay > 0 && <i className="soft" style={{ width: `${(p.inPlay / most) * 100}%` }} />}
                    </span>
                    <ul className="earned">
                      {p.lines.map((l, i) => (
                        <li key={i}>
                          <span><i className={l.banked ? "key" : "key soft"} aria-hidden="true" />{l.label}{l.note && ` (${l.note})`}<span className="sr">{l.banked ? ", banked" : ", in play"}</span></span>
                          <b>{inr(l.amount)}</b>
                        </li>
                      ))}
                    </ul>
                  </li>
                );
              })}
            </ul>
          )}
          {without.length > 0 && <p style={{ marginTop: 20 }}>Nothing so far: {without.join(", ")}.</p>}
        </section>
        <section>
          <h2>When money gets banked</h2>
          <p className="words">A weekly prize is banked once the admin confirms the winner. TSW25K places stay in play until the end of {fmtDate(addDays(short.end, GRACE_DAYS))}, and Mumbai Marathon places until the end of {fmtDate(addDays(main.end, GRACE_DAYS))}, once late entries are in. Amounts follow the pool and the current split, so they can still change if someone else pays in or the split is changed.</p>
        </section>
      </div>
    </main>
  );
}

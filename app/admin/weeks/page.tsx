import { AdminFrame } from "@/components/AdminFrame";
import { Avatar } from "@/components/Avatar";
import { Crown } from "@/components/Crown";
import { RepeatToggle } from "@/components/RepeatToggle";
import { confirmWeek, reopenWeek } from "../actions";
import { requireAdmin } from "@/lib/auth";
import { getWeeklyResults, listAthletes } from "@/lib/data";
import { WEEKS, fmtDate, todayIST } from "@/lib/challenges";

export default async function Page() {
  await requireAdmin();
  const [{ results, name, entrants, repeat }, athletes] = await Promise.all([getWeeklyResults(), listAthletes()]);
  const taken = new Set(repeat ? [] : results.filter((r) => r.confirmed).map((r) => r.winner));
  const photo = new Map(athletes.map((a) => [a.id, a.photo]));
  const today = todayIST();
  const done = results.filter((r) => r.confirmed).length;
  return (
    <AdminFrame tone="weeks" title="Weekly winners"
      intro="Until you confirm a week, its winner follows the current times. Only paid Mumbai Marathon entrants can win. For a tie, pick who wins."
      stats={[[done, "confirmed"], [results.length - done, "waiting for you"], [WEEKS.length - results.length, "still to finish"]]}>
      <RepeatToggle on={repeat} />
      <ol className="weekcards">
        {WEEKS.map((w) => {
          const r = results.find((x) => x.start === w.start);
          const dates = `${fmtDate(w.start)} to ${fmtDate(w.end)}`;
          const state = !r ? (w.start <= today ? "live" : "ahead") : r.confirmed ? "confirmed" : "waiting";
          return (
            <li key={w.start} className="weekcard" data-state={state}>
              <p className="weekno"><b>{w.number}</b><span>{dates}</span></p>
              {!r ? <p className="weekstate">{state === "live" ? "Being run now" : "Not started"}</p> : (
                <>
                  <p className="weekwho">
                    {r.winner && <Avatar name={name.get(r.winner) ?? "?"} photo={photo.get(r.winner) ?? null} />}
                    <span>
                      <b>{r.winner ? name.get(r.winner) ?? "Unknown" : r.tied.length ? `Tied: ${r.tied.map((t) => name.get(t)).join(", ")}` : "No eligible winner"}{r.confirmed && <Crown />}</b>
                      <small>{r.confirmed ? "Confirmed" : r.winner ? "In line, not confirmed" : r.tied.length ? "You decide" : "Nobody eligible moved"}</small>
                    </span>
                  </p>
                  {r.confirmed ? (
                    <form action={reopenWeek}><input type="hidden" name="week" value={r.start} /><button className="txt" aria-label={`Reopen week ${w.number}`}>Reopen</button></form>
                  ) : (
                    <form action={confirmWeek} className="form confirm" key={r.winner}>
                      <input type="hidden" name="week" value={r.start} />
                      <select name="athlete" defaultValue={r.winner ?? ""} required aria-label={`Winner for ${dates}`}>
                        <option value="" disabled>Choose a winner</option>
                        {entrants.filter((a) => !taken.has(a.id)).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                      </select>
                      <button className="btn">Confirm</button>
                    </form>
                  )}
                </>
              )}
            </li>
          );
        })}
      </ol>
    </AdminFrame>
  );
}

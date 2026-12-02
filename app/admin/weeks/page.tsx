import { AdminBar } from "@/components/AdminBar";
import { RepeatToggle } from "@/components/RepeatToggle";
import { confirmWeek, reopenWeek } from "../actions";
import { requireAdmin } from "@/lib/auth";
import { getWeeklyResults } from "@/lib/data";
import { fmtDate } from "@/lib/challenges";

export default async function Page() {
  await requireAdmin();
  const { results, name, entrants, repeat } = await getWeeklyResults();
  const taken = new Set(repeat ? [] : results.filter((r) => r.confirmed).map((r) => r.winner));
  return (
    <>
      <AdminBar at="/admin/weeks" />
      <main className="wrap">
        <h1>Weekly winners</h1>
        <p style={{ marginBottom: 20 }}>Until you confirm a week, its winner follows the current times. Only paid Mumbai Marathon entrants can win. For a tie, pick who wins.</p>
        <RepeatToggle on={repeat} />
        {results.length === 0 && <p>No week has finished yet.</p>}
        <ul className="list">
          {results.map((r) => (
            <li key={r.start} className="person">
              <b style={{ width: 180 }}>{fmtDate(r.start)} to {fmtDate(r.end)}</b>
              {r.confirmed ? (
                <>
                  <span style={{ flex: 1 }}>{name.get(r.winner!) ?? "Unknown"}, confirmed</span>
                  <form action={reopenWeek}><input type="hidden" name="week" value={r.start} /><button className="txt">Reopen</button></form>
                </>
              ) : (
                <form action={confirmWeek} className="form" key={r.winner}>
                  <input type="hidden" name="week" value={r.start} />
                  <select name="athlete" defaultValue={r.winner ?? ""} required aria-label={`Winner for ${fmtDate(r.start)}`} style={{ width: 240 }}>
                    <option value="" disabled>{r.tied.length ? `Tied: ${r.tied.map((t) => name.get(t)).join(", ")}` : "Choose a winner"}</option>
                    {entrants.filter((a) => !taken.has(a.id)).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                  </select>
                  <button className="btn">Confirm</button>
                </form>
              )}
            </li>
          ))}
        </ul>
      </main>
    </>
  );
}

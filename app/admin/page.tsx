import Link from "next/link";
import { AdminFrame } from "@/components/AdminFrame";
import { ActivityForm, DeleteButton } from "@/components/AdminForms";
import { Avatar } from "@/components/Avatar";
import { SportIcon } from "@/components/SportIcon";
import { requireAdmin } from "@/lib/auth";
import { listActivities, listAthletes } from "@/lib/data";
import { SPORT_LABEL, WEIGHT, fmtDate, fmtDuration, todayIST, weekOf } from "@/lib/challenges";

export default async function Page({ searchParams }: { searchParams: Promise<{ edit?: string }> }) {
  await requireAdmin();
  const { edit: editId } = await searchParams;
  const [athletes, acts] = await Promise.all([listAthletes(), listActivities()]);
  const edit = acts.find((a) => a.id === editId);
  const photo = new Map(athletes.map((a) => [a.id, a.photo]));
  const today = todayIST();
  const week = weekOf(today);
  const days = [...new Set(acts.map((a) => a.date))];
  return (
    <AdminFrame tone="activities" title={edit ? "Edit activity" : "Log an activity"}
      intro={edit ? `Changing ${edit.athlete}’s entry from ${fmtDate(edit.date, true)}.` : "Someone moved. Put it on the board."}
      stats={[[acts.length, "activities logged"], [acts.filter((a) => a.date >= week.start && a.date <= week.end).length, "this week"],
        [`${Math.floor(acts.reduce((s, a) => s + a.seconds, 0) / 3600)}h`, "recorded in all"]]}>
      <div className="logdesk">
        <section className="sheetcard" aria-label={edit ? "Edit activity" : "Add activity"}>
          {athletes.length === 0 ? <p>Start by <Link href="/admin/athletes">adding athletes</Link>.</p>
            : <ActivityForm key={edit?.id ?? "new"} athletes={athletes} today={today} edit={edit} />}
          {edit && <p className="cancel"><Link href="/admin">Cancel editing</Link></p>}
        </section>
        <section className="logbook">
          <h2>Logbook</h2>
          {acts.length === 0 && <p>Nothing logged yet.</p>}
          {days.map((d) => (
            <div key={d} className="day">
              <h3>{d === today ? "Today" : fmtDate(d, true)}</h3>
              <ul>
                {acts.filter((a) => a.date === d).map((a) => (
                  <li key={a.id} className="entry" data-editing={a.id === edit?.id || undefined}>
                    <Avatar name={a.athlete} photo={photo.get(a.athleteId) ?? null} />
                    <span className="what"><b>{a.athlete}</b>
                      <small><SportIcon sport={a.sport} />{SPORT_LABEL[a.sport]}{WEIGHT[a.sport] !== 100 && `, counts ${WEIGHT[a.sport]}%`}</small></span>
                    <b className="clocked">{fmtDuration(a.seconds)}</b>
                    <span className="acts">
                      <Link href={`/admin?edit=${a.id}`} aria-label={`Edit ${a.athlete}'s ${fmtDuration(a.seconds)}`}>Edit</Link>
                      <DeleteButton kind="activity" id={a.id} what={`${a.athlete}'s ${fmtDuration(a.seconds)}`} />
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>
      </div>
    </AdminFrame>
  );
}

import Link from "next/link";
import { AdminBar } from "@/components/AdminBar";
import { ActivityForm, DeleteButton } from "@/components/AdminForms";
import { requireAdmin } from "@/lib/auth";
import { listActivities, listAthletes } from "@/lib/data";
import { SPORT_LABEL, WEIGHT, fmtDate, fmtDuration, todayIST } from "@/lib/challenges";

export default async function Page({ searchParams }: { searchParams: Promise<{ edit?: string }> }) {
  await requireAdmin();
  const { edit: editId } = await searchParams;
  const [athletes, acts] = await Promise.all([listAthletes(), listActivities()]);
  const edit = acts.find((a) => a.id === editId);
  return (
    <>
      <AdminBar at="/admin" />
      <main className="wrap split">
        <section>
          <h1>{edit ? "Edit activity" : "Add activity"}</h1>
          {athletes.length === 0 ? <p>Start by <Link href="/admin/athletes">adding athletes</Link>.</p>
            : <ActivityForm key={edit?.id ?? "new"} athletes={athletes} today={todayIST()} edit={edit} />}
          {edit && <p style={{ marginTop: 16 }}><Link href="/admin">Cancel editing</Link></p>}
        </section>
        <section>
          <h2>{acts.length ? `All activities (${acts.length})` : "All activities"}</h2>
          {acts.length === 0 && <p>Nothing logged yet.</p>}
          <ul className="list">
            {acts.map((a) => (
              <li key={a.id} className="entry">
                <span className="when">{fmtDate(a.date, true)}</span>
                <span><b>{a.athlete}</b><small>{SPORT_LABEL[a.sport]}{WEIGHT[a.sport] !== 100 && `, counts ${WEIGHT[a.sport]}%`}</small></span>
                <b>{fmtDuration(a.seconds)}</b>
                <span className="acts">
                  <Link href={`/admin?edit=${a.id}`}>Edit</Link>
                  <DeleteButton kind="activity" id={a.id} what={`${a.athlete}'s ${fmtDuration(a.seconds)}`} />
                </span>
              </li>
            ))}
          </ul>
        </section>
      </main>
    </>
  );
}

import { AdminBar } from "@/components/AdminBar";
import { AthleteForm, DeleteButton } from "@/components/AdminForms";
import { requireAdmin } from "@/lib/auth";
import { listAthletes } from "@/lib/data";

export default async function Page() {
  const admin = await requireAdmin();
  const athletes = await listAthletes();
  return (
    <>
      <AdminBar at="/admin/athletes" username={admin.username} />
      <main className="wrap split">
        <section>
          <h1>Add athlete</h1>
          <AthleteForm />
        </section>
        <section>
          <h2>Entered athletes</h2>
          <p style={{ marginBottom: 12 }}>Ticked challenges decide which boards they appear on and the size of each pool. Everyone is on the weekly board.</p>
          {athletes.length === 0 && <p>Nobody yet.</p>}
          <ul className="list">
            {athletes.map((a) => (
              <li key={a.id} className="person">
                <AthleteForm athlete={a} />
                {a.logged === 0 && <DeleteButton kind="athlete" id={a.id} what={a.name} />}
              </li>
            ))}
          </ul>
        </section>
      </main>
    </>
  );
}

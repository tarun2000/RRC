import { AdminBar } from "@/components/AdminBar";
import { AthleteForm, DeleteButton } from "@/components/AdminForms";
import { PhotoPicker } from "@/components/PhotoPicker";
import { requireAdmin } from "@/lib/auth";
import { listAthletes } from "@/lib/data";

export default async function Page() {
  await requireAdmin();
  const athletes = await listAthletes();
  return (
    <>
      <AdminBar at="/admin/athletes" />
      <main className="wrap split">
        <section>
          <h1>Add athlete</h1>
          <AthleteForm />
        </section>
        <section>
          <h2>Entered athletes</h2>
          <p style={{ marginBottom: 12 }}>Everyone shows on every board. Ticked challenges mark who has entered, and only paid entries hold a position and count towards the pool. Photos show publicly on the boards.</p>
          {athletes.length === 0 && <p>Nobody yet.</p>}
          <ul className="list">
            {athletes.map((a) => (
              <li key={a.id} className="person">
                <PhotoPicker id={a.id} name={a.name} photo={a.photo} />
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

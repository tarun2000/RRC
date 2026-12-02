import { AdminBar } from "@/components/AdminBar";
import { ApproveForm, AthleteForm, DeleteButton } from "@/components/AdminForms";
import { requireAdmin } from "@/lib/auth";
import { linkedAthleteIds, listAthletes, listRequests } from "@/lib/data";

export default async function Page() {
  const admin = await requireAdmin();
  const [athletes, requests, linked] = await Promise.all([listAthletes(), listRequests(), linkedAthleteIds()]);
  const unlinked = athletes.filter((a) => !linked.has(a.id));
  return (
    <>
      <AdminBar at="/admin/athletes" username={admin.username} />
      <main className="wrap split">
        <section>
          <h1>Add athlete</h1>
          <AthleteForm />
        </section>
        <section>
          {requests.length > 0 && (
            <div style={{ marginBottom: 44 }}>
              <h2>Asking to join</h2>
              <ul className="list">
                {requests.map((r) => (
                  <li key={r.id} className="person">
                    <span style={{ flexBasis: "100%" }}>
                      <b>{r.name}</b>{r.email && ` (${r.email})`}, entering {[r.short && "TSW25K", r.main && "Mumbai Marathon"].filter(Boolean).join(" and ") || "weekly only"}
                    </span>
                    <ApproveForm id={r.id} name={r.name} athletes={unlinked} />
                    <DeleteButton kind="request" id={r.id} what={r.name} label="Decline" />
                  </li>
                ))}
              </ul>
            </div>
          )}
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

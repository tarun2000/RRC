import { AdminFrame } from "@/components/AdminFrame";
import { AthleteForm, DeleteButton } from "@/components/AdminForms";
import { PhotoPicker } from "@/components/PhotoPicker";
import { requireAdmin } from "@/lib/auth";
import { listAthletes } from "@/lib/data";
import { CHALLENGES } from "@/lib/challenges";

export default async function Page() {
  await requireAdmin();
  const athletes = await listAthletes();
  const paid = [athletes.filter((a) => a.paidShort).length, athletes.filter((a) => a.paidMain).length];
  return (
    <AdminFrame tone="athletes" title="Athletes"
      intro="Everyone gets a bib and shows on every board. Only paid entries hold a position and add to the pool. Photos are public."
      stats={[[athletes.length, "athletes"], [paid[0], "paid for TSW25K"], [paid[1], "paid for Mumbai"],
        [`₹${(paid[0] * CHALLENGES.short.fee + paid[1] * CHALLENGES.main.fee).toLocaleString("en-IN")}`, "collected"]]}>
      <section className="bib newbib" aria-labelledby="new-athlete">
        <h2 id="new-athlete">New bib</h2>
        <AthleteForm />
      </section>
      {athletes.length === 0 && <p>Nobody yet.</p>}
      <ul className="bibs">
        {athletes.map((a) => (
          <li key={a.id} className="bib">
            <PhotoPicker id={a.id} name={a.name} photo={a.photo} />
            <AthleteForm athlete={a} />
            <div className="bibfoot">
              <span>{a.logged ? `${a.logged} ${a.logged === 1 ? "activity" : "activities"} logged` : "Nothing logged"}</span>
              {a.logged === 0 && <DeleteButton kind="athlete" id={a.id} what={a.name} />}
            </div>
          </li>
        ))}
      </ul>
    </AdminFrame>
  );
}

import { AdminBar } from "@/components/AdminBar";
import { SplitForm } from "@/components/AdminForms";
import { requireAdmin } from "@/lib/auth";
import { getSplits, listAthletes } from "@/lib/data";
import { CHALLENGES } from "@/lib/challenges";

export default async function Page() {
  await requireAdmin();
  const [splits, athletes] = await Promise.all([getSplits(), listAthletes()]);
  const paid = { short: athletes.filter((a) => a.paidShort).length, main: athletes.filter((a) => a.paidMain).length };
  return (
    <>
      <AdminBar at="/admin/prizes" />
      <main className="wrap">
        <h1>Prize split</h1>
        <p style={{ marginBottom: 28, maxWidth: "66ch" }}>Each split has to add up to 100%. Saving changes the prizes everywhere straight away, including weeks already won, because the weekly reserve is shared equally across all nine weeks.</p>
        <div className="splits">
          {(["main", "short"] as const).map((b) => (
            <section key={b}>
              <h2>{b === "main" ? "Mumbai Marathon" : "TSW25K"}</h2>
              <SplitForm board={b} split={splits[b]} start={{ shares: CHALLENGES[b].shares, weeklyShare: CHALLENGES[b].weeklyShare }} pool={CHALLENGES[b].fee * paid[b]} />
            </section>
          ))}
        </div>
      </main>
    </>
  );
}

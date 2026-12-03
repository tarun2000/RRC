import { AdminFrame } from "@/components/AdminFrame";
import { SplitForm } from "@/components/AdminForms";
import { requireAdmin } from "@/lib/auth";
import { getSplits, listAthletes } from "@/lib/data";
import { CHALLENGES } from "@/lib/challenges";

export default async function Page() {
  await requireAdmin();
  const [splits, athletes] = await Promise.all([getSplits(), listAthletes()]);
  const pool = {
    short: CHALLENGES.short.fee * athletes.filter((a) => a.paidShort).length,
    main: CHALLENGES.main.fee * athletes.filter((a) => a.paidMain).length,
  };
  return (
    <AdminFrame tone="prizes" title="Prize split"
      intro="Each split has to add up to 100%. Saving changes the prizes everywhere straight away, including weeks already won, because the weekly reserve is shared equally across all nine weeks."
      stats={[[`₹${pool.main.toLocaleString("en-IN")}`, "Mumbai pool"], [`₹${pool.short.toLocaleString("en-IN")}`, "TSW25K pool"]]}>
      <div className="splits">
        {(["main", "short"] as const).map((b) => (
          <section key={b} className="sheetcard" data-board={b} aria-labelledby={`split-${b}`}>
            <h2 id={`split-${b}`}>{b === "main" ? "Mumbai Marathon" : "TSW25K"}</h2>
            <SplitForm board={b} split={splits[b]} start={{ shares: CHALLENGES[b].shares, weeklyShare: CHALLENGES[b].weeklyShare }} pool={pool[b]} />
          </section>
        ))}
      </div>
    </AdminFrame>
  );
}

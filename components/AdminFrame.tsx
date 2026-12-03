import Link from "next/link";
import type { ReactNode } from "react";
import { logout } from "@/app/admin/actions";
import { Logo } from "./Logo";

const LINKS = [["/admin", "Activities", "activities"], ["/admin/athletes", "Athletes", "athletes"], ["/admin/weeks", "Weekly winners", "weeks"], ["/admin/prizes", "Prizes", "prizes"]] as const;
export type Tone = (typeof LINKS)[number][2];

/** The same bend as the leaderboards, cropped by the header. */
export function Bend() {
  const lanes = [90, 136, 182, 228, 274, 320];
  return (
    <svg className="bend" width="620" height="340" aria-hidden="true">
      <path className="bend-fill" d="M-1400 250H210A90 90 0 0 0 300 160V-900H530V160A320 320 0 0 1 210 480H-1400Z" />
      {lanes.map((r) => <path key={r} className="bend-line" d={`M-1400 ${160 + r}H210A${r} ${r} 0 0 0 ${210 + r} 160V-900`} />)}
    </svg>
  );
}

export function AdminFrame({ tone, title, intro, stats, children }: {
  tone: Tone; title: string; intro: ReactNode; stats: [string | number, string][]; children: ReactNode;
}) {
  return (
    <div className="desk" data-tone={tone}>
      <header className="deskhead">
        <Bend />
        <div className="deskbar">
          <Link href="/" aria-label="View leaderboards"><Logo /></Link>
          <nav aria-label="Admin">
            {LINKS.map(([href, label, id]) => <Link key={href} href={href} aria-current={tone === id ? "page" : undefined}>{label}</Link>)}
          </nav>
          <form action={logout}><button className="txt">Log out</button></form>
        </div>
        <div className="desktitle">
          <h1>{title}</h1>
          <p>{intro}</p>
          <dl className="stats">{stats.map(([n, label]) => <div key={label}><dd>{n}</dd><dt>{label}</dt></div>)}</dl>
        </div>
      </header>
      <main className="deskmain">{children}</main>
    </div>
  );
}

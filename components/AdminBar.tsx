import Link from "next/link";
import { logout } from "@/app/admin/actions";
import { Logo } from "./Logo";
const LINKS = [["/admin", "Activities"], ["/admin/athletes", "Athletes"], ["/admin/weeks", "Weekly winners"], ["/admin/prizes", "Prizes"]] as const;
export function AdminBar({ at }: { at: string }) {
  return (
    <header className="bar">
      <Link href="/" aria-label="View leaderboards"><Logo /></Link>
      <nav aria-label="Admin">
        {LINKS.map(([href, label]) => <Link key={href} href={href} aria-current={at === href ? "page" : undefined}>{label}</Link>)}
      </nav>
      <form action={logout}><button className="txt">Log out</button></form>
    </header>
  );
}

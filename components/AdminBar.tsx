import Link from "next/link";
import { logout } from "@/app/admin/actions";
import { Logo } from "./Logo";
const LINKS = [["/admin", "Activities"], ["/admin/athletes", "Athletes"], ["/admin/team", "Admins"]] as const;
export function AdminBar({ at, username }: { at: string; username: string }) {
  return (
    <header className="bar">
      <Link href="/" aria-label="View leaderboards"><Logo /></Link>
      <nav aria-label="Admin">
        {LINKS.map(([href, label]) => <Link key={href} href={href} aria-current={at === href ? "page" : undefined}>{label}</Link>)}
      </nav>
      <span>{username}</span>
      <form action={logout}><button className="txt">Log out</button></form>
    </header>
  );
}

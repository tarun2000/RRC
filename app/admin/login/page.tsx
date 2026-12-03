import Link from "next/link";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/AdminForms";
import { Bend } from "@/components/AdminFrame";
import { Logo } from "@/components/Logo";
import { isAdmin, loginConfigured } from "@/lib/auth";
export const dynamic = "force-dynamic";
export default async function Page() {
  if (await isAdmin()) redirect("/admin");
  return (
    <main className="gate" data-tone="activities">
      <Bend />
      <div className="gatehead">
        <Link href="/" aria-label="View leaderboards"><Logo /></Link>
        <h1>Officials only</h1>
        <p>Admins log the activities. Everyone else can just <Link href="/">watch the leaderboard</Link>.</p>
      </div>
      <section className="bib gatebib" aria-label="Log in">
        {loginConfigured() ? <LoginForm /> : <p className="msg err">Login isn’t set up yet. Add ADMIN_EMAIL and ADMIN_PASSWORD to the app’s environment settings.</p>}
      </section>
    </main>
  );
}

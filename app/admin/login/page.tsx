import Link from "next/link";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/AdminForms";
import { isAdmin, loginConfigured } from "@/lib/auth";
export const dynamic = "force-dynamic";
export default async function Page() {
  if (await isAdmin()) redirect("/admin");
  return (
    <main className="gate">
      <h1>Admin login</h1>
      <p>Admins log activities. Everyone else can just <Link href="/">watch the leaderboard</Link>.</p>
      {loginConfigured() ? <LoginForm /> : <p className="msg err">Login isn’t set up yet. Add ADMIN_EMAIL and ADMIN_PASSWORD to the app’s environment settings.</p>}
    </main>
  );
}

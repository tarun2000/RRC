import Link from "next/link";
import { redirect } from "next/navigation";
import { GoogleButton } from "@/components/GoogleButton";
import { LoginForm } from "@/components/AdminForms";
import { currentAdmin, hasAdmins } from "@/lib/auth";
export default async function Page() {
  if (await currentAdmin()) redirect("/admin");
  if (!(await hasAdmins())) redirect("/admin/signup");
  return (
    <main className="gate">
      <h1>Admin login</h1>
      <p>Admins log activities. Everyone else can just <Link href="/">watch the leaderboard</Link>.</p>
      <GoogleButton intent="login" />
      <LoginForm />
      <p style={{ marginTop: 20 }}>Got an invite? <Link href="/admin/signup">Sign up</Link></p>
    </main>
  );
}

import Link from "next/link";
import { GoogleButton } from "@/components/GoogleButton";
import { SignupForm } from "@/components/AdminForms";
import { hasAdmins } from "@/lib/auth";
export const metadata = { title: "Admin signup", referrer: "no-referrer" };
export default async function Page({ searchParams }: { searchParams: Promise<{ code?: string | string[]; error?: string }> }) {
  const { code, error } = await searchParams;
  const first = !(await hasAdmins());
  return (
    <main className="gate">
      <h1>Admin signup</h1>
      <p>{first ? "First admin: use the ADMIN_SETUP_CODE from the app’s environment settings." : "Signup is by invite. Ask an existing admin for a link."}</p>
      {error && <p className="msg err" role="alert">{error === "throttled" ? "Too many attempts. Wait 15 minutes and try again." : "That invite code is wrong, used or expired."}</p>}
      <GoogleButton intent="admin" code={typeof code === "string" ? code : ""} />
      <SignupForm code={typeof code === "string" ? code : ""} />
      <p style={{ marginTop: 20 }}>Already an admin? <Link href="/admin/login">Log in</Link></p>
    </main>
  );
}

import Link from "next/link";
import { logout } from "@/app/admin/actions";
import { JoinForm } from "@/components/AdminForms";
import { GoogleButton } from "@/components/GoogleButton";
import { Logo } from "@/components/Logo";
import { currentAdmin, currentMember, ensureMemberForAdmin } from "@/lib/auth";
import { googleEnabled } from "@/lib/google";
import { notFound } from "next/navigation";
export const dynamic = "force-dynamic";
export const metadata = { title: "Athlete sign-in", robots: { index: false } };

export default async function Page({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  if (!googleEnabled()) notFound();
  const { error } = await searchParams;
  const admin = await currentAdmin();
  if (admin) await ensureMemberForAdmin(admin.id, admin.username);
  const member = await currentMember();
  return (
    <div className="admin">
      <header className="bar"><Link href="/" aria-label="View leaderboards"><Logo /></Link></header>
      <main className="gate" style={{ paddingTop: "8vh" }}>
        {error && <p className="msg err" role="alert">Google sign-in didn’t finish. Try again.</p>}
        {!member && !admin && <><h1>Athlete sign-in</h1><p>Join the challenge, or find your lane on the board.</p><GoogleButton intent="login" solo /></>}
        {!member && admin && <><h1>Join as an athlete</h1><p>Link your Google account to your admin login first.</p><p><Link href="/admin/team">Go to Admins</Link></p></>}
        {member && !member.athleteId && !member.requested && <><h1>Join RRC</h1><p>An admin approves you before you show up on the board. Entry fees are paid outside the app.</p><JoinForm name={member.name} /></>}
        {member && !member.athleteId && member.requested && <><h1>Request sent</h1><p>{member.name}, an admin will add you to the board. In the meantime, get some hours in and share them on WhatsApp.</p></>}
        {member?.athleteId && <><h1>You’re in, {member.name}</h1><p><Link href={`/athlete/${member.athleteId}`}>Your activities</Link></p><p><Link href="/">Leaderboards</Link></p></>}
        {(member || admin) && <form action={logout} style={{ marginTop: 28 }}><button className="txt">Log out</button></form>}
      </main>
    </div>
  );
}

import { AdminBar } from "@/components/AdminBar";
import { DeleteButton, InviteLink } from "@/components/AdminForms";
import { createInvite, revokeInvite } from "../actions";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";

export default async function Page() {
  const admin = await requireAdmin();
  const c = await db();
  const admins = (await c.execute("SELECT id, username FROM admins ORDER BY created_at")).rows;
  const invites = (await c.execute({ sql: "SELECT code, expires_at FROM invites WHERE used_by IS NULL AND expires_at > ? ORDER BY expires_at DESC", args: [Date.now()] })).rows;
  return (
    <>
      <AdminBar at="/admin/team" username={admin.username} />
      <main className="wrap">
        <h1>Admins</h1>
        <ul className="list" style={{ marginBottom: 48 }}>
          {admins.map((a) => (
            <li key={String(a.id)} className="person">
              <b>{String(a.username)}</b>
              {a.id === admin.id ? <span>You</span> : <DeleteButton kind="admin" id={String(a.id)} what={String(a.username)} label="Remove" />}
            </li>
          ))}
        </ul>
        <h2>Invite links</h2>
        <p style={{ marginBottom: 16 }}>Each link creates one admin account and lasts 7 days. Send it only to the person you’re inviting.</p>
        <form action={createInvite}><button className="btn">Create invite link</button></form>
        <ul className="list" style={{ marginTop: 16 }}>
          {invites.map((i) => (
            <li key={String(i.code)} className="invite">
              <InviteLink code={String(i.code)} />
              <form action={revokeInvite}><input type="hidden" name="code" value={String(i.code)} /><button className="txt del">Revoke</button></form>
            </li>
          ))}
        </ul>
      </main>
    </>
  );
}

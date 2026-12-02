import { randomUUID } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { createAdmin, currentAdmin, startSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { baseUrl, finishGoogle, googleEnabled } from "@/lib/google";
import { isThrottled, recordFailure, throttleKey } from "@/lib/throttle";

const go = (path: string) => NextResponse.redirect(new URL(path, baseUrl()));

export async function GET(req: NextRequest) {
  if (!googleEnabled()) return go("/");
  const g = await finishGoogle(req.nextUrl.searchParams);
  if (!g) return go("/me?error=google");
  const c = await db();
  const owner = (await c.execute({ sql: "SELECT id FROM admins WHERE google_sub = ?", args: [g.sub] })).rows[0];

  if (g.intent === "link") {
    const admin = await currentAdmin();
    if (!admin) return go("/admin/login");
    if (owner) return go(`/admin/team?google=${owner.id === admin.id ? "linked" : "taken"}`);
    await c.execute({ sql: "UPDATE admins SET google_sub = ? WHERE id = ?", args: [g.sub, admin.id] });
    return go("/admin/team?google=linked");
  }

  if (owner) {
    await startSession(String(owner.id));
    return go("/admin");
  }

  if (g.intent === "admin") {
    const key = await throttleKey("signup");
    if (await isThrottled(key)) return go("/admin/signup?error=throttled");
    const stem = g.email.split("@")[0].replace(/[^A-Za-z0-9_.-]/g, "").slice(0, 17).padEnd(3, "0");
    const taken = (await c.execute({ sql: "SELECT 1 FROM admins WHERE username = ?", args: [stem] })).rows.length;
    const username = taken ? `${stem}-${randomUUID().slice(0, 6)}` : stem;
    const id = await createAdmin({ username, password: "", googleSub: g.sub, code: g.invite });
    if (!id) {
      await recordFailure(key);
      return go("/admin/signup?error=code");
    }
    await startSession(id);
    return go("/admin");
  }

  await c.execute({
    sql: `INSERT INTO members (id, google_sub, email, name) VALUES (?, ?, ?, ?)
          ON CONFLICT (google_sub) DO UPDATE SET email = excluded.email`,
    args: [randomUUID(), g.sub, g.email, g.name],
  });
  const m = (await c.execute({ sql: "SELECT id FROM members WHERE google_sub = ?", args: [g.sub] })).rows[0];
  await startSession(String(m.id));
  return go("/me");
}

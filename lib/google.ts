import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";

const COOKIE = "rrc_oauth";
const PATH = "/auth/google/callback";
export type Intent = "login" | "admin" | "link";
type Pending = { state: string; nonce: string; verifier: string; intent: Intent; invite: string };

export const googleEnabled = () => !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);

export function baseUrl() {
  if (process.env.APP_URL) return process.env.APP_URL;
  const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  return host ? `https://${host}` : `http://localhost:${process.env.PORT || 3000}`;
}
const redirectUri = () => new URL(PATH, baseUrl()).toString();

/** Remembers this attempt in a short-lived cookie and returns Google's sign-in URL. */
export async function beginGoogle(intent: Intent, invite: string) {
  const rnd = () => randomBytes(32).toString("base64url");
  const p: Pending = { state: rnd(), nonce: rnd(), verifier: rnd(), intent, invite: invite.slice(0, 100) };
  (await cookies()).set(COOKIE, JSON.stringify(p), {
    httpOnly: true, sameSite: "lax", path: PATH, maxAge: 600, secure: process.env.NODE_ENV === "production",
  });
  return "https://accounts.google.com/o/oauth2/v2/auth?" + new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID!, redirect_uri: redirectUri(), response_type: "code",
    scope: "openid email profile", state: p.state, nonce: p.nonce, prompt: "select_account",
    code_challenge: createHash("sha256").update(p.verifier).digest("base64url"), code_challenge_method: "S256",
  });
}

/** Single use: the cookie is cleared whatever the outcome. Returns null if anything doesn't check out. */
export async function finishGoogle(params: URLSearchParams) {
  const jar = await cookies();
  const raw = jar.get(COOKIE)?.value;
  jar.set(COOKIE, "", { path: PATH, maxAge: 0 });
  if (!raw) return null;
  try {
    const p = JSON.parse(raw) as Pending;
    const code = params.get("code");
    if (!code || !p.state || params.get("state") !== p.state) return null;
    const res = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST", cache: "no-store",
      body: new URLSearchParams({
        code, client_id: process.env.GOOGLE_CLIENT_ID!, client_secret: process.env.GOOGLE_CLIENT_SECRET!,
        redirect_uri: redirectUri(), grant_type: "authorization_code", code_verifier: p.verifier,
      }),
    });
    if (!res.ok) {
      console.error("Google token exchange failed", res.status);
      return null;
    }
    // The token comes straight from Google over TLS, so OpenID Connect lets us rely on that
    // instead of checking the signature. The claims still have to be for us and for this attempt.
    const { id_token } = (await res.json()) as { id_token: string };
    const c = JSON.parse(Buffer.from(id_token.split(".")[1], "base64url").toString());
    const issued = c.iss === "https://accounts.google.com" || c.iss === "accounts.google.com";
    if (!issued || c.aud !== process.env.GOOGLE_CLIENT_ID || c.nonce !== p.nonce || c.exp * 1000 < Date.now()) return null;
    if (!c.sub || !c.email || c.email_verified !== true) return null;
    return {
      intent: p.intent, invite: p.invite,
      sub: String(c.sub), email: String(c.email), name: String(c.name || c.email.split("@")[0]).slice(0, 40),
    };
  } catch (e) {
    console.error("Google sign-in failed", e instanceof Error ? e.message : "unknown");
    return null;
  }
}

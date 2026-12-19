import { timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { config } from "@/lib/config";
import { DASHBOARD_COOKIE, cookieOptions } from "@/lib/cookies";
import { founderSecrets } from "@/lib/dashboard";
import { newSession } from "@/lib/founder-session";
import { clientAddress, signInThrottle } from "@/lib/throttle";
import { verifyTotp } from "@/lib/totp";

function same(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Pages a founder can sign in to, and return to afterwards. */
const PAGES = new Set(["/dashboard", "/admin"]);

const back = (page: string, error: "1" | "wait") =>
  new Response(null, { status: 303, headers: { Location: `${page}?error=${error}` } });

/**
 * Founder sign-in for the dashboard and the content admin page: the password, then a
 * one-time code when DASHBOARD_TOTP_SECRET is set. Failed attempts are throttled per
 * address and overall, and each sign-in gets its own expiring session.
 */
export async function POST(request: Request) {
  const secrets = founderSecrets();
  const form = await request.formData();
  const next = String(form.get("next") ?? "");
  const page = PAGES.has(next) ? next : "/dashboard";
  const address = clientAddress(request.headers);
  if (!signInThrottle.allowed(address)) return back(page, "wait");

  const password = String(form.get("password") ?? "");
  const code = String(form.get("code") ?? "");
  const passwordOk = !!secrets && same(password, secrets.password);
  // The code is checked even after a wrong password, so timing doesn't reveal which failed.
  const codeOk = !secrets?.totpSecret || verifyTotp(secrets.totpSecret, code);
  if (!secrets || !passwordOk || !codeOk) {
    signInThrottle.fail(address);
    return back(page, "1");
  }
  signInThrottle.succeed(address);
  const session = newSession(secrets, config().secret);
  (await cookies()).set(DASHBOARD_COOKIE, session.value, {
    ...cookieOptions,
    maxAge: session.maxAge,
  });
  return new Response(null, { status: 303, headers: { Location: page } });
}

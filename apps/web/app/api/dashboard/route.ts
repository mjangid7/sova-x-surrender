import { timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { config } from "@/lib/config";
import { DASHBOARD_COOKIE, cookieOptions } from "@/lib/cookies";
import { signedDashboardToken } from "@/lib/dashboard";

function same(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Pages a founder can sign in to, and return to afterwards. */
const PAGES = new Set(["/dashboard", "/admin"]);

/** Founder sign-in for the dashboard and the content admin page. */
export async function POST(request: Request) {
  const { dashboardPassword, secret } = config();
  const form = await request.formData();
  const password = String(form.get("password") ?? "");
  const next = String(form.get("next") ?? "");
  const page = PAGES.has(next) ? next : "/dashboard";
  if (!dashboardPassword || !same(password, dashboardPassword)) {
    return new Response(null, { status: 303, headers: { Location: `${page}?error=1` } });
  }
  (await cookies()).set(DASHBOARD_COOKIE, signedDashboardToken(password, secret), {
    ...cookieOptions,
    maxAge: 60 * 60 * 12,
  });
  return new Response(null, { status: 303, headers: { Location: page } });
}

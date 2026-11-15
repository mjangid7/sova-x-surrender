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

/** Founder sign-in for the dashboard. */
export async function POST(request: Request) {
  const { dashboardPassword, secret } = config();
  const form = await request.formData();
  const password = String(form.get("password") ?? "");
  if (!dashboardPassword || !same(password, dashboardPassword)) {
    return new Response(null, { status: 303, headers: { Location: "/dashboard?error=1" } });
  }
  (await cookies()).set(DASHBOARD_COOKIE, signedDashboardToken(password, secret), {
    ...cookieOptions,
    maxAge: 60 * 60 * 12,
  });
  return new Response(null, { status: 303, headers: { Location: "/dashboard" } });
}

import "server-only";
import { createHash } from "node:crypto";
import { cookies } from "next/headers";
import { sign, verify } from "./codes";
import { config } from "./config";
import { DASHBOARD_COOKIE } from "./cookies";

/** The value a valid dashboard cookie carries. It changes whenever the password does. */
export function dashboardToken(password: string): string {
  return createHash("sha256").update(`dashboard:${password}`).digest("base64url");
}

export function signedDashboardToken(password: string, secret: string): string {
  return sign(dashboardToken(password), secret);
}

export async function isFounder(): Promise<boolean> {
  const { dashboardPassword, secret } = config();
  if (!dashboardPassword) return false;
  const value = verify((await cookies()).get(DASHBOARD_COOKIE)?.value, secret);
  return value === dashboardToken(dashboardPassword);
}

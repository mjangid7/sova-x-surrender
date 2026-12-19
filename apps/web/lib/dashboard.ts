import "server-only";
import { cookies } from "next/headers";
import { config } from "./config";
import { DASHBOARD_COOKIE } from "./cookies";
import { isLiveSession, type FounderSecrets } from "./founder-session";

/** The founder's secrets from the configuration, or null when the dashboard is off. */
export function founderSecrets(): FounderSecrets | null {
  const { dashboardPassword, dashboardTotpSecret, dashboardSessionsAfter } = config();
  if (!dashboardPassword) return null;
  return {
    password: dashboardPassword,
    totpSecret: dashboardTotpSecret,
    sessionsAfter: dashboardSessionsAfter,
  };
}

/** Whether a one-time code is asked for at sign-in. */
export function needsCode(): boolean {
  return !!config().dashboardTotpSecret;
}

export async function isFounder(): Promise<boolean> {
  const secrets = founderSecrets();
  if (!secrets) return false;
  return isLiveSession((await cookies()).get(DASHBOARD_COOKIE)?.value, secrets, config().secret);
}

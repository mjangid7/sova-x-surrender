import "server-only";
import { assertLegalDetails } from "./legal";
import { base32Decode } from "./totp";

/**
 * Server configuration. Everything that needs an account or a key comes from the
 * environment, so the site runs locally with no keys at all (an in-memory store
 * and a development secret), and production fails loudly if a key is missing.
 */
export interface SiteConfig {
  supabase: { url: string; serviceRoleKey: string } | null;
  dashboardPassword: string | null;
  /** Base32 secret for the founder's one-time codes. Required in production with a password. */
  dashboardTotpSecret: string | null;
  /** Founder sessions issued before this time are refused. */
  dashboardSessionsAfter: Date | null;
  secret: string;
  siteUrl: string;
  headlineVariants: string[];
}

const DEV_SECRET = "dev-only-secret-not-for-production";
/** The shortest founder password production accepts. */
export const MIN_DASHBOARD_PASSWORD = 16;

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]", "0.0.0.0", "host.docker.internal"]);

/** Whether a URL points at this machine, as the Docker test setup's SITE_URL does. */
export function isLocalUrl(url: string): boolean {
  try {
    return LOCAL_HOSTS.has(new URL(url).hostname);
  } catch {
    return false;
  }
}

/** Environment variables that hosting providers set on a deployed site. */
const HOSTED = ["VERCEL", "VERCEL_ENV", "NETLIFY", "RENDER", "FLY_APP_NAME", "RAILWAY_ENVIRONMENT"];

export function readConfig(env: Record<string, string | undefined> = process.env): SiteConfig {
  const siteUrl = (env.SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
  // The in-memory store switch is for `docker compose` on a laptop only. It turns off the
  // production checks, so it is refused anywhere that looks deployed.
  // SURRENDER_ALLOW_MEMORY_STORE is the pre-rebrand name, accepted as a deprecated alias.
  const memoryStore =
    env.SOVA_ALLOW_MEMORY_STORE === "1" || env.SURRENDER_ALLOW_MEMORY_STORE === "1";
  if (memoryStore) {
    const host = HOSTED.find((name) => env[name]);
    if (host || !isLocalUrl(siteUrl))
      throw new Error(
        `SOVA_ALLOW_MEMORY_STORE is for local testing only and is refused here (${
          host ? `${host} is set` : `SITE_URL is ${siteUrl}`
        })`,
      );
  }
  const production = env.NODE_ENV === "production" && !memoryStore;
  const url = env.SUPABASE_URL;
  const key = env.SUPABASE_SERVICE_ROLE_KEY;
  if (production && (!url || !key)) {
    throw new Error("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required in production");
  }
  // The legal pages must not ship bracketed placeholders (company, grievance
  // officer) to production; see lib/legal.ts.
  if (production) assertLegalDetails(env);
  const secret = env.SITE_SECRET ?? (production ? undefined : DEV_SECRET);
  if (!secret || secret.length < 16) {
    throw new Error("SITE_SECRET must be set to at least 16 characters");
  }

  const dashboardPassword = env.DASHBOARD_PASSWORD || (production ? null : "founder");
  const dashboardTotpSecret = env.DASHBOARD_TOTP_SECRET?.trim() || null;
  if (dashboardTotpSecret && base32Decode(dashboardTotpSecret).length < 10)
    throw new Error("DASHBOARD_TOTP_SECRET must be a base32 secret of at least 16 characters");
  if (production && dashboardPassword) {
    if (dashboardPassword.length < MIN_DASHBOARD_PASSWORD)
      throw new Error(
        `DASHBOARD_PASSWORD must be at least ${MIN_DASHBOARD_PASSWORD} characters in production`,
      );
    if (!dashboardTotpSecret)
      throw new Error("DASHBOARD_TOTP_SECRET is required in production with a dashboard password");
  }
  const after = env.DASHBOARD_SESSIONS_AFTER ? new Date(env.DASHBOARD_SESSIONS_AFTER) : null;
  if (after && Number.isNaN(after.getTime()))
    throw new Error("DASHBOARD_SESSIONS_AFTER must be an ISO date and time");

  return {
    supabase: url && key ? { url, serviceRoleKey: key } : null,
    dashboardPassword,
    dashboardTotpSecret,
    dashboardSessionsAfter: after,
    secret,
    siteUrl,
    headlineVariants: (env.HEADLINE_VARIANTS ?? "a,b,c")
      .split(",")
      .map((v) => v.trim())
      .filter((v) => ["a", "b", "c", "d"].includes(v)),
  };
}

let cached: SiteConfig | undefined;
export function config(): SiteConfig {
  cached ??= readConfig();
  return cached;
}

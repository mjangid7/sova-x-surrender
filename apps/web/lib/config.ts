import "server-only";

/**
 * Server configuration. Everything that needs an account or a key comes from the
 * environment, so the site runs locally with no keys at all (an in-memory store
 * and a development secret), and production fails loudly if a key is missing.
 */
export interface SiteConfig {
  supabase: { url: string; serviceRoleKey: string } | null;
  dashboardPassword: string | null;
  secret: string;
  siteUrl: string;
  headlineVariants: string[];
}

const DEV_SECRET = "dev-only-secret-not-for-production";

export function readConfig(env: Record<string, string | undefined> = process.env): SiteConfig {
  const production = env.NODE_ENV === "production" && env.SURRENDER_ALLOW_MEMORY_STORE !== "1";
  const url = env.SUPABASE_URL;
  const key = env.SUPABASE_SERVICE_ROLE_KEY;
  if (production && (!url || !key)) {
    throw new Error("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required in production");
  }
  const secret = env.SITE_SECRET ?? (production ? undefined : DEV_SECRET);
  if (!secret || secret.length < 16) {
    throw new Error("SITE_SECRET must be set to at least 16 characters");
  }
  return {
    supabase: url && key ? { url, serviceRoleKey: key } : null,
    dashboardPassword: env.DASHBOARD_PASSWORD || (production ? null : "founder"),
    secret,
    siteUrl: (env.SITE_URL ?? "http://localhost:3000").replace(/\/$/, ""),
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

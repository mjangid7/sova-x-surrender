/**
 * App configuration. Public values only: the Supabase URL and anon key are safe to
 * ship in the app, because row-level security decides what each member can read.
 * With no Supabase configured, the app runs on a development login (code 123456).
 */
export interface AppConfig {
  supabase: { url: string; anonKey: string } | null;
  /** Match (Release 3) stays hidden unless this is set; the server has its own switch. */
  matchEnabled: boolean;
  /**
   * The super app preview: every planned feature as UI with sample data and no backend
   * (docs/08-super-app-plan.md). On by default in development mode (no Supabase), and
   * off when Supabase is set unless EXPO_PUBLIC_PREVIEW_FEATURES is "true".
   */
  previewEnabled: boolean;
  /** development, preview, staging or production: set per build profile in eas.json. */
  appEnv: string;
  /**
   * The development login (code 123456) needs no SMS and accepts any number, so it exists
   * only in development and internal preview builds. Staging and production builds refuse
   * to start without Supabase (here and in app.config.js) rather than fall back to it.
   */
  devLoginAllowed: boolean;
}

const STORE_ENVS = new Set(["staging", "production"]);

export function readConfig(env: Record<string, string | undefined>): AppConfig {
  const url = env.EXPO_PUBLIC_SUPABASE_URL;
  const anonKey = env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
  const appEnv = env.EXPO_PUBLIC_APP_ENV || "development";
  if (STORE_ENVS.has(appEnv) && !(url && anonKey))
    throw new Error(
      `A ${appEnv} build needs EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY`,
    );
  return {
    appEnv,
    devLoginAllowed: !STORE_ENVS.has(appEnv),
    supabase: url && anonKey ? { url, anonKey } : null,
    matchEnabled: env.EXPO_PUBLIC_MATCH_ENABLED === "true",
    previewEnabled:
      env.EXPO_PUBLIC_PREVIEW_FEATURES === "true" ||
      (env.EXPO_PUBLIC_PREVIEW_FEATURES !== "false" && !(url && anonKey)),
  };
}

// Expo inlines EXPO_PUBLIC_* variables at build time, so they must be read by name.
export const config = readConfig({
  EXPO_PUBLIC_SUPABASE_URL: process.env.EXPO_PUBLIC_SUPABASE_URL,
  EXPO_PUBLIC_SUPABASE_ANON_KEY: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY,
  EXPO_PUBLIC_MATCH_ENABLED: process.env.EXPO_PUBLIC_MATCH_ENABLED,
  EXPO_PUBLIC_PREVIEW_FEATURES: process.env.EXPO_PUBLIC_PREVIEW_FEATURES,
  EXPO_PUBLIC_APP_ENV: process.env.EXPO_PUBLIC_APP_ENV,
});

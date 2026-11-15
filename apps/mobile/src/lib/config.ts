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
}

export function readConfig(env: Record<string, string | undefined>): AppConfig {
  const url = env.EXPO_PUBLIC_SUPABASE_URL;
  const anonKey = env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
  return {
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
});

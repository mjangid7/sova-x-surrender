/**
 * App configuration. Public values only: the Supabase URL and anon key are safe to
 * ship in the app, because row-level security decides what each member can read.
 * With no Supabase configured, the app runs on a development login (code 123456).
 */
export interface AppConfig {
  supabase: { url: string; anonKey: string } | null;
}

export function readConfig(env: Record<string, string | undefined>): AppConfig {
  const url = env.EXPO_PUBLIC_SUPABASE_URL;
  const anonKey = env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
  return { supabase: url && anonKey ? { url, anonKey } : null };
}

// Expo inlines EXPO_PUBLIC_* variables at build time, so they must be read by name.
export const config = readConfig({
  EXPO_PUBLIC_SUPABASE_URL: process.env.EXPO_PUBLIC_SUPABASE_URL,
  EXPO_PUBLIC_SUPABASE_ANON_KEY: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY,
});

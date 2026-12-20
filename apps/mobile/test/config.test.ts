import { describe, expect, it } from "vitest";
import { readConfig } from "../src/lib/config";

describe("readConfig", () => {
  it("uses Supabase only when both public values are set", () => {
    expect(readConfig({}).supabase).toBeNull();
    expect(readConfig({ EXPO_PUBLIC_SUPABASE_URL: "http://x" }).supabase).toBeNull();
    expect(
      readConfig({ EXPO_PUBLIC_SUPABASE_URL: "http://x", EXPO_PUBLIC_SUPABASE_ANON_KEY: "k" })
        .supabase,
    ).toEqual({ url: "http://x", anonKey: "k" });
  });

  it("keeps Match hidden unless it is switched on", () => {
    expect(readConfig({}).matchEnabled).toBe(false);
    expect(readConfig({ EXPO_PUBLIC_MATCH_ENABLED: "1" }).matchEnabled).toBe(false);
    expect(readConfig({ EXPO_PUBLIC_MATCH_ENABLED: "true" }).matchEnabled).toBe(true);
  });

  it("shows the preview in development mode, and with Supabase only when switched on", () => {
    const supabase = { EXPO_PUBLIC_SUPABASE_URL: "http://x", EXPO_PUBLIC_SUPABASE_ANON_KEY: "k" };
    expect(readConfig({}).previewEnabled).toBe(true);
    expect(readConfig({ EXPO_PUBLIC_PREVIEW_FEATURES: "false" }).previewEnabled).toBe(false);
    expect(readConfig(supabase).previewEnabled).toBe(false);
    expect(readConfig({ ...supabase, EXPO_PUBLIC_PREVIEW_FEATURES: "true" }).previewEnabled).toBe(
      true,
    );
  });

  it("never shows the preview in staging or production builds, even when switched on", () => {
    const supabase = { EXPO_PUBLIC_SUPABASE_URL: "http://x", EXPO_PUBLIC_SUPABASE_ANON_KEY: "k" };
    for (const appEnv of ["staging", "production"])
      expect(
        readConfig({
          ...supabase,
          EXPO_PUBLIC_APP_ENV: appEnv,
          EXPO_PUBLIC_PREVIEW_FEATURES: "true",
        }).previewEnabled,
      ).toBe(false);
  });

  it("allows the development login only outside store builds", () => {
    expect(readConfig({}).devLoginAllowed).toBe(true);
    expect(readConfig({ EXPO_PUBLIC_APP_ENV: "preview" }).devLoginAllowed).toBe(true);
    const store = { EXPO_PUBLIC_SUPABASE_URL: "http://x", EXPO_PUBLIC_SUPABASE_ANON_KEY: "k" };
    expect(readConfig({ ...store, EXPO_PUBLIC_APP_ENV: "production" }).devLoginAllowed).toBe(false);
    expect(readConfig({ ...store, EXPO_PUBLIC_APP_ENV: "staging" }).devLoginAllowed).toBe(false);
  });

  it("refuses a store build with no Supabase project", () => {
    expect(() => readConfig({ EXPO_PUBLIC_APP_ENV: "production" })).toThrow(
      /needs EXPO_PUBLIC_SUPABASE_URL/,
    );
    expect(() =>
      readConfig({ EXPO_PUBLIC_APP_ENV: "staging", EXPO_PUBLIC_SUPABASE_URL: "http://x" }),
    ).toThrow();
  });
});

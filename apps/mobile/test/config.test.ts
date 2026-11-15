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
});

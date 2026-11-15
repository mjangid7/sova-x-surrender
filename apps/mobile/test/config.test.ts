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
});

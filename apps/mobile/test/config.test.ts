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
});

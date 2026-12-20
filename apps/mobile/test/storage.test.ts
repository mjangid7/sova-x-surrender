import { describe, expect, it } from "vitest";
import { legacyKey, withLegacyMigration } from "../src/lib/storage-keys";
import type { KeyValueStore } from "../src/lib/storage";

function memory(seed: Record<string, string> = {}): KeyValueStore & { map: Map<string, string> } {
  const map = new Map(Object.entries(seed));
  return {
    map,
    getItem: async (k) => map.get(k) ?? null,
    setItem: async (k, v) => void map.set(k, v),
    removeItem: async (k) => void map.delete(k),
  };
}

describe("storage key migration", () => {
  it("maps sova keys to their surrender-era names", () => {
    expect(legacyKey("sova.locale")).toBe("surrender.locale");
    expect(legacyKey("sova.member.v1")).toBe("surrender.preview.v1");
    expect(legacyKey("sova.member.sync.v1")).toBe("surrender.preview.sync.v1");
    expect(legacyKey("other.key")).toBeNull();
  });

  it("reads the legacy key once and migrates it forward", async () => {
    const base = memory({ "surrender.locale": "hi" });
    const store = withLegacyMigration(base);
    expect(await store.getItem("sova.locale")).toBe("hi");
    expect(base.map.get("sova.locale")).toBe("hi");
    expect(base.map.has("surrender.locale")).toBe(false);
  });

  it("prefers the new key and removes both on delete", async () => {
    const base = memory({ "sova.locale": "en", "surrender.locale": "hi" });
    const store = withLegacyMigration(base);
    expect(await store.getItem("sova.locale")).toBe("en");
    await store.removeItem("sova.locale");
    expect(base.map.size).toBe(0);
  });
});

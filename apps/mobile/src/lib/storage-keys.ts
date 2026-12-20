import type { KeyValueStore } from "./storage";

/**
 * Pre-rebrand keys were `surrender.*` (member state was `surrender.preview.*`).
 * Reads fall back to the legacy key once and migrate the value forward, so an
 * existing install keeps its session, locale, lock and member state.
 */
export function legacyKey(key: string): string | null {
  if (key === "sova.member.v1") return "surrender.preview.v1";
  if (key === "sova.member.sync.v1") return "surrender.preview.sync.v1";
  return key.startsWith("sova.") ? `surrender.${key.slice("sova.".length)}` : null;
}

export function withLegacyMigration(store: KeyValueStore): KeyValueStore {
  return {
    async getItem(key) {
      const value = await store.getItem(key);
      if (value !== null) return value;
      const legacy = legacyKey(key);
      if (!legacy) return null;
      const old = await store.getItem(legacy);
      if (old !== null) {
        await store.setItem(key, old);
        await store.removeItem(legacy);
      }
      return old;
    },
    setItem: (key, value) => store.setItem(key, value),
    async removeItem(key) {
      await store.removeItem(key);
      const legacy = legacyKey(key);
      if (legacy) await store.removeItem(legacy);
    },
  };
}

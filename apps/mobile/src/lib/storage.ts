import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import { withLegacyMigration } from "./storage-keys";

/** The minimal storage interface Supabase Auth and the app need. */
export interface KeyValueStore {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

// SecureStore values are limited to about 2 KB, and a session is larger, so values are
// split into chunks. Keys may contain only letters, digits, ".", "-" and "_".
const CHUNK = 1800;
const safe = (key: string) => key.replace(/[^A-Za-z0-9._-]/g, "_");

const secureStore: KeyValueStore = {
  async getItem(key) {
    const count = await SecureStore.getItemAsync(`${safe(key)}.n`);
    if (!count) return null;
    const parts: string[] = [];
    for (let i = 0; i < Number(count); i++) {
      const part = await SecureStore.getItemAsync(`${safe(key)}.${i}`);
      if (part === null) return null;
      parts.push(part);
    }
    return parts.join("");
  },
  async setItem(key, value) {
    const chunks = value.match(new RegExp(`[\\s\\S]{1,${CHUNK}}`, "g")) ?? [""];
    for (const [i, chunk] of chunks.entries())
      await SecureStore.setItemAsync(`${safe(key)}.${i}`, chunk);
    await SecureStore.setItemAsync(`${safe(key)}.n`, String(chunks.length));
  },
  async removeItem(key) {
    const count = Number((await SecureStore.getItemAsync(`${safe(key)}.n`)) ?? 0);
    for (let i = 0; i < count; i++) await SecureStore.deleteItemAsync(`${safe(key)}.${i}`);
    await SecureStore.deleteItemAsync(`${safe(key)}.n`);
  },
};

/** Browser storage, used only when the app runs on the web during development. */
const webStore: KeyValueStore = {
  async getItem(key) {
    try {
      return globalThis.localStorage?.getItem(key) ?? null;
    } catch {
      return null;
    }
  },
  async setItem(key, value) {
    try {
      globalThis.localStorage?.setItem(key, value);
    } catch {
      // Storage can be unavailable in private windows. The session then lasts one page load.
    }
  },
  async removeItem(key) {
    try {
      globalThis.localStorage?.removeItem(key);
    } catch {
      // See setItem.
    }
  },
};

export const storage: KeyValueStore = withLegacyMigration(
  Platform.OS === "web" ? webStore : secureStore,
);

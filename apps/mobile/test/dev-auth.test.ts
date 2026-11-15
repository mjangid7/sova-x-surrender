import { describe, expect, it } from "vitest";
import { DEV_CODE, DevAuth } from "../src/lib/auth/dev";
import type { KeyValueStore } from "../src/lib/storage";

function memoryStore(): KeyValueStore {
  const map = new Map<string, string>();
  return {
    getItem: async (k) => map.get(k) ?? null,
    setItem: async (k, v) => void map.set(k, v),
    removeItem: async (k) => void map.delete(k),
  };
}

describe("DevAuth", () => {
  it("signs in with the development code and persists the session", async () => {
    const store = memoryStore();
    const auth = new DevAuth(store);
    const seen: (string | null)[] = [];
    auth.onChange((s) => seen.push(s?.phone ?? null));

    expect(await auth.verifyCode("+919800000001", DEV_CODE)).toEqual({
      ok: false,
      error: "invalid_code",
    });
    await auth.sendCode("+919800000001");
    expect(await auth.verifyCode("+919800000001", "000000")).toEqual({
      ok: false,
      error: "invalid_code",
    });
    expect(await auth.verifyCode("+919800000001", DEV_CODE)).toEqual({ ok: true });

    const session = await new DevAuth(store).getSession();
    expect(session?.phone).toBe("+919800000001");
    expect(session?.userId).toMatch(/^[0-9a-f-]{36}$/);

    await auth.signOut();
    expect(await auth.getSession()).toBeNull();
    expect(seen).toEqual(["+919800000001", null]);
  });
});

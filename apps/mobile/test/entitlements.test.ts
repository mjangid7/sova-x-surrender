import { describe, expect, it } from "vitest";
import { FREE_LIMITS } from "@sova/shared";
import { LocalApi } from "../src/lib/api/local";
import type { KeyValueStore } from "../src/lib/storage";

function memoryStore(): KeyValueStore {
  const map = new Map<string, string>();
  return {
    getItem: async (k) => map.get(k) ?? null,
    setItem: async (k, v) => void map.set(k, v),
    removeItem: async (k) => void map.delete(k),
  };
}

describe("local entitlements (development stand-in)", () => {
  it("is the free plan with no purchase surface, and counts coach usage", async () => {
    const api = new LocalApi(memoryStore(), "member-1");
    const before = await api.getEntitlements();
    expect(before.plan).toBe("free");
    expect(before.grants).toEqual([]);
    expect(before.flags.paywallEnabled).toBe(false);
    expect(before.limits.coachMessagesPerDay).toBe(FREE_LIMITS.coachMessagesPerDay);
    expect(before.limits.coachMessagesRemaining).toBe(FREE_LIMITS.coachMessagesPerDay);

    await api.sendCoachMessage("hello", null, () => undefined);
    const after = await api.getEntitlements();
    expect(after.limits.coachMessagesUsedToday).toBe(1);
    expect(after.limits.coachMessagesRemaining).toBe(FREE_LIMITS.coachMessagesPerDay - 1);
  });
});

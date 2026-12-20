import { describe, expect, it } from "vitest";
import { LocalApi } from "../src/lib/api/local";
import { LocalMatchApi } from "../src/lib/api/match-local";
import type { KeyValueStore } from "../src/lib/storage";

function memoryStore(): KeyValueStore {
  const map = new Map<string, string>();
  return {
    getItem: async (k) => map.get(k) ?? null,
    setItem: async (k, v) => void map.set(k, v),
    removeItem: async (k) => void map.delete(k),
  };
}

describe("LocalMatchApi", () => {
  it("walks a member from the checklist to a guided conversation", async () => {
    const store = memoryStore();
    const me = new LocalApi(store, "member");
    const api = new LocalMatchApi(store, "member", me);

    const before = await api.getStatus();
    expect(before.eligible).toBe(false);
    expect(before.checks.age).toBe(false);
    expect((await api.getSuggestions()).ok).toBe(false);

    await me.saveProfile({
      display_name: "Ravi",
      date_of_birth: "1994-03-02",
      relationship_status: "single",
      language: "en",
      reminder_time: null,
      timezone: "Asia/Kolkata",
    });
    for (const area of [
      "money",
      "career",
      "children",
      "household",
      "in_laws",
      "big_decisions",
    ] as const)
      await me.saveExpectation({ area, stance: "shared", non_negotiable: false, note: null });
    expect(
      await api.saveProfile({
        city: "Pune",
        gender: "man",
        seeking: "woman",
        minAge: 30,
        maxAge: 24,
        open: true,
      }),
    ).toMatchObject({ ok: false });
    await api.saveProfile({
      city: "Pune",
      gender: "man",
      seeking: "woman",
      minAge: 24,
      maxAge: 35,
      open: true,
    });
    await api.completeDevVerification();
    expect((await api.getStatus()).checks).toMatchObject({
      verified: true,
      profile: true,
      membership: false,
    });

    await api.setMembership(true);
    expect((await api.getStatus()).eligible).toBe(true);
    const suggestions = await api.getSuggestions();
    if (!suggestions.ok) throw new Error("expected suggestions");
    expect(suggestions.value).toHaveLength(2);
    const [first, second] = suggestions.value;
    // The fit is there before anything else.
    expect(first?.fit.aligned.length).toBeGreaterThan(0);

    const passed = await api.respond(second?.id ?? "", "pass");
    expect(passed).toMatchObject({ ok: true, value: { conversationId: null } });
    const mutual = await api.respond(first?.id ?? "", "interested");
    const conversationId = mutual.ok ? mutual.value.conversationId : null;
    expect(conversationId).toBeTruthy();

    const c = await api.getConversation(conversationId ?? "");
    expect(c?.messages[0]).toMatchObject({ author: "guide" });
    expect(await api.sendMessage(conversationId ?? "", "Hello")).toEqual({ ok: true });
    expect(await api.becomeCouple(conversationId ?? "")).toMatchObject({
      ok: true,
      value: { waiting: true },
    });

    const link = await api.requestFamilyLink(first?.id ?? "");
    expect(link.ok && link.value.url).toContain("/f/");

    await api.report(first?.id ?? "", "disrespect");
    const after = await api.getSuggestions();
    expect(after.ok && after.value.map((s) => s.id)).not.toContain(first?.id);
    expect((await api.getConversation(conversationId ?? ""))?.status).toBe("closed");
  });
});

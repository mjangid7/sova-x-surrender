import { describe, expect, it } from "vitest";
import type { Lesson } from "@sova/shared";
import { LOCAL_DAILY_LIMIT, LocalApi, localLessons, streakOf } from "../src/lib/api/local";
import { pickLanguage } from "../src/lib/api/lessons";
import { sseParser } from "../src/lib/api/sse";
import { isAdult, parseBirthDate, parseTime } from "../src/lib/dates";
import type { KeyValueStore } from "../src/lib/storage";

function memoryStore(): KeyValueStore {
  const map = new Map<string, string>();
  return {
    getItem: async (k) => map.get(k) ?? null,
    setItem: async (k, v) => void map.set(k, v),
    removeItem: async (k) => void map.delete(k),
  };
}

describe("sseParser", () => {
  it("handles events split across chunks", () => {
    const parse = sseParser();
    expect(parse('event: delta\ndata: {"text":"Hel')).toEqual([]);
    expect(parse('lo"}\n\nevent: done\ndata: {"remaining":3}\n\n')).toEqual([
      { event: "delta", data: { text: "Hello" } },
      { event: "done", data: { remaining: 3 } },
    ]);
  });

  it("skips malformed events", () => {
    expect(sseParser()("event: delta\ndata: {oops\n\n")).toEqual([]);
  });
});

describe("dates", () => {
  const today = new Date("2026-11-15T12:00:00Z");
  it("reads DD-MM-YYYY birth dates", () => {
    expect(parseBirthDate("02-04-1995", today)).toBe("1995-04-02");
    expect(parseBirthDate("2/4/1995", today)).toBe("1995-04-02");
    expect(parseBirthDate("31-02-1995", today)).toBeNull();
    expect(parseBirthDate("01-01-2030", today)).toBeNull();
    expect(parseBirthDate("1995-04-02", today)).toBeNull();
  });

  it("refuses under-18s", () => {
    expect(isAdult("2008-11-15", today)).toBe(true);
    expect(isAdult("2008-11-16", today)).toBe(false);
  });

  it("reads reminder times", () => {
    expect(parseTime("8:05")).toBe("08:05");
    expect(parseTime("20.30")).toBe("20:30");
    expect(parseTime("24:00")).toBeNull();
  });
});

describe("pickLanguage", () => {
  const lesson = (position: number, language: "en" | "hi", version = 1): Lesson => ({
    id: `${position}-${language}-${version}`,
    position,
    title: "t",
    body: "b",
    version,
    published: true,
    language,
  });

  it("prefers the member's language, then English, then the newest version", () => {
    const picked = pickLanguage(
      [lesson(1, "en"), lesson(1, "hi"), lesson(2, "en"), lesson(2, "en", 2)],
      "hi",
    );
    expect(picked.map((l) => l.id)).toEqual(["1-hi-1", "2-en-2"]);
  });
});

describe("LocalApi", () => {
  it("keeps one check-in a day and counts the streak", async () => {
    const api = new LocalApi(memoryStore(), "u1", 0);
    expect((await api.checkIn(3, "fine")).ok).toBe(true);
    expect(await api.checkIn(4, null)).toEqual({ ok: false, error: "already_checked_in" });
    const data = await api.getCheckins();
    expect(data).toMatchObject({ doneToday: true, streak: 1 });
    expect(streakOf(["2026-11-14", "2026-11-13"], "2026-11-15")).toBe(2);
  });

  it("streams the coach and enforces the daily limit", async () => {
    const api = new LocalApi(memoryStore(), "u1", 0);
    let text = "";
    const first = await api.sendCoachMessage("hello", null, (d) => (text += d));
    expect(first.ok).toBe(true);
    expect(text).toContain("Development mode");
    if (!first.ok) return;
    const thread = await api.getThread(first.threadId);
    expect(thread?.messages.map((l) => l.role)).toEqual(["member", "coach"]);
    for (let i = 1; i < LOCAL_DAILY_LIMIT; i++)
      await api.sendCoachMessage("again", first.threadId, () => undefined);
    const over = await api.sendCoachMessage("one more", first.threadId, () => undefined);
    expect(over).toMatchObject({ ok: false, error: "daily_limit" });
  });

  it("deletes one coach conversation and keeps the others", async () => {
    const api = new LocalApi(memoryStore(), "u1", 0);
    const first = await api.sendCoachMessage("hello", null, () => undefined);
    const second = await api.sendCoachMessage("another topic", null, () => undefined);
    if (!first.ok || !second.ok) throw new Error("not sent");
    await api.deleteThread(first.threadId);
    expect((await api.getThreads()).map((t) => t.id)).toEqual([second.threadId]);
    expect(await api.getThread(first.threadId)).toBeNull();
  });

  it("keeps consent default-off and append-only in development", async () => {
    const api = new LocalApi(memoryStore(), "u1", 0);
    expect(await api.getConsent()).toEqual({ current: [], history: [] });
    await api.setConsent("cycle_empathy_cues", true, { source: "cycle" });
    let ledger = await api.getConsent();
    expect(ledger.current).toMatchObject([{ scope: "cycle_empathy_cues", granted: true }]);
    await api.setConsent("cycle_empathy_cues", false, { source: "settings" });
    ledger = await api.getConsent();
    expect(ledger.current).toMatchObject([{ scope: "cycle_empathy_cues", granted: false }]);
    expect(ledger.history.map((e) => e.action)).toEqual(["revoked", "granted"]);
  });

  it("saves lesson progress and deletes everything with the account", async () => {
    const store = memoryStore();
    const api = new LocalApi(store, "u1", 0);
    const first = localLessons()[0];
    if (!first) throw new Error("no lessons");
    await api.saveLessonProgress(first.id, { answer: "my answer", completed: true });
    expect((await api.getLessonProgress())[0]).toMatchObject({ answer: "my answer" });
    await api.deleteAccount();
    expect(await api.getLessonProgress()).toEqual([]);
  });
});

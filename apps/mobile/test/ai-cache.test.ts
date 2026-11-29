import { describe, expect, it } from "vitest";
import {
  AnswerCache,
  checkinAsk,
  checkupAsk,
  dataset,
  fingerprint,
  profileAsk,
  similarity,
  type Ask,
} from "../src/learn/ai-cache";
import { checkupFor } from "../src/learn/checkups";

const DAY = "2026-11-18";

function memoryStore() {
  const data = new Map<string, string>();
  return {
    data,
    getItem: async (k: string) => data.get(k) ?? null,
    setItem: async (k: string, v: string) => void data.set(k, v),
    removeItem: async (k: string) => void data.delete(k),
  };
}

const fine = (situation: Parameters<typeof checkupFor>[0]) =>
  Object.fromEntries(checkupFor(situation).map((q) => [q.id, 2]));

describe("fingerprints", () => {
  it("ignore answer order and repeats, and differ by context", () => {
    const a: Ask = {
      kind: "checkin",
      context: { mood: "low" },
      answers: ["tag:work", "need:stress"],
    };
    const b: Ask = {
      kind: "checkin",
      context: { mood: "low" },
      answers: ["need:stress", "tag:work", "tag:work"],
    };
    expect(fingerprint(a)).toBe(fingerprint(b));
    expect(fingerprint({ ...a, context: { mood: "good" } })).not.toBe(fingerprint(a));
  });

  it("never contain what the member wrote", () => {
    const ask = checkinAsk(2, "Work. My boss Rahul shouted at me and I feel overwhelmed", DAY);
    const all = JSON.stringify(ask) + fingerprint(ask);
    expect(all).not.toMatch(/Rahul|boss|shouted/);
    expect(ask.answers).toContain("tag:work");
    expect(ask.answers).toContain("need:stress");
  });

  it("measure similarity as shared answers", () => {
    expect(similarity(["a", "b", "c", "d"], ["a", "b", "c", "d"])).toBe(1);
    expect(similarity(["a", "b", "c", "d"], ["a", "b", "c", "e"])).toBeCloseTo(0.6);
    expect(similarity(["q:x=1", "q:y=2"], ["q:x=1", "q:y=0"])).toBe(0.5);
  });
});

describe("the cache", () => {
  it("writes once, then serves the same answers from the cache", async () => {
    let writes = 0;
    const cache = new AnswerCache(memoryStore(), () => `answer ${++writes}`);
    const ask = checkinAsk(1, "Money, Sleep. can't stop worrying", DAY);
    const first = await cache.respond(ask);
    const second = await cache.respond(
      checkinAsk(1, "Sleep, Money. totally different words, worried", DAY),
    );
    expect(first.source).toBe("generated");
    expect(second.source).toBe("cache");
    expect(second.text).toBe(first.text);
    expect(writes).toBe(1);
  });

  it("serves a close match for the same context, but not across contexts", async () => {
    const cache = new AnswerCache(null, () => "written");
    const base = { ...fine("married"), "mar-load": 0, "mar-fights": 1 };
    await cache.respond(checkupAsk("married", { ...base, "all-support": 1 }));
    const near = await cache.respond(checkupAsk("married", base));
    expect(near.source).toBe("similar");
    expect(near.similarity).toBeCloseTo(5 / 6);
    const other = await cache.respond(checkupAsk("engaged", { ...fine("engaged"), "eng-us": 1 }));
    expect(other.text).not.toBe("");
  });

  it("answers common patterns from the dataset straight away", async () => {
    let writes = 0;
    const cache = new AnswerCache(null, () => `answer ${++writes}`);
    const answer = await cache.respond(
      checkupAsk("divorced", { ...fine("divorced"), "div-kindness": 0 }),
    );
    expect(answer.source).toBe("dataset");
    expect(answer.text).toMatch(/self-talk/i);
    expect(writes).toBe(0);
  });

  it("survives a restart through storage", async () => {
    const store = memoryStore();
    const ask = profileAsk({
      attachment: "anxious",
      language: "time",
      conflict: "direct",
      money: "family",
    });
    const first = await new AnswerCache(store).respond(ask);
    const again = await new AnswerCache(store).respond(ask);
    expect(first.source).toBe("generated");
    expect(again.source).toBe("cache");
    expect(again.text).toMatch(/move closer/);
  });

  it("counts what it served", async () => {
    const cache = new AnswerCache(null);
    await cache.respond(checkinAsk(5, "Friends", DAY));
    await cache.respond(checkinAsk(4, "Friends", DAY));
    expect(cache.stats.served).toBe(2);
    expect(cache.stats.exact).toBe(2);
  });
});

describe("the dataset", () => {
  it("covers every situation's check-up and every check-in mood and tag, once each", () => {
    const d = dataset();
    expect(new Set(d.map((e) => e.key)).size).toBe(d.length);
    expect(d.filter((e) => e.kind === "checkup")).toHaveLength(11 * 7);
    expect(d.filter((e) => e.kind === "checkin")).toHaveLength(3 * 8);
    for (const e of d) expect(e.text.length, e.key).toBeGreaterThan(20);
  });
});

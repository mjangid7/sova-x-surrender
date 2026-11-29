import { describe, expect, it } from "vitest";
import { engine, forYou } from "@surrender/shared/engine";
import { AnswerCache, untangleAsk } from "../src/learn/ai-cache";
import { read } from "../src/learn/insight";
import { kindInfo, kinds, untangle, untangleQuestions } from "../src/learn/untangle";

const DAY = "2026-11-18";
const all = (score: number) => Object.fromEntries(untangleQuestions.map((q) => [q.id, score]));

describe("untangle it", () => {
  it("points to building it when the signals are healthy", () => {
    const r = untangle("wants", all(2), DAY);
    expect(r.path).toBe("build");
    expect(r.warnings).toEqual([]);
    expect(r.steps[0]).toMatch(/three-year/);
    expect(r.decideBy).toBe("2026-12-09");
  });

  it("asks once and sets a date when signals are mixed", () => {
    expect(untangle("undefined", all(1), DAY).path).toBe("ask");
  });

  it("steps back when it costs more than it gives", () => {
    expect(untangle("onoff", all(0), DAY).path).toBe("step");
  });

  it("treats no respect as a red flag, whatever else is good", () => {
    const r = untangle("family", { ...all(2), "un-respect": 0 }, DAY);
    expect(r.redFlag).toBe(true);
    expect(r.path).toBe("step");
  });

  it("is careful when the other person isn't free", () => {
    const early = untangle("other", { ...all(2), "un-time": 2 }, DAY);
    expect(early.warnings[0]).toMatch(/not free/);
    const long = untangle("other", { ...all(2), "un-time": 0 }, DAY);
    expect(long.path).toBe("step");
  });

  it("feeds what it found into the coach's picks", () => {
    const signals = untangleQuestions.map((q) => ({
      day: DAY,
      source: "checkup" as const,
      question: q.id,
      score: q.id === "un-feeling" ? 0 : 2,
    }));
    expect(read(signals, DAY).needs[0]?.id).toBe("anxiety");
  });

  it("has stories or guides for every kind of complicated", () => {
    const guides = forYou(engine.guides, 28, "dating", { situation: "complicated" });
    const stories = forYou(engine.stories, 28, "dating", { situation: "complicated" });
    for (const k of kinds) {
      const topic = kindInfo[k].topic;
      const found = [...guides, ...stories].filter(
        (i) => i.topic === topic && i.situations?.includes("complicated"),
      );
      expect(found.length, k).toBeGreaterThan(0);
    }
  });

  it("caches its read like any other answer", async () => {
    const cache = new AnswerCache(null);
    const first = await cache.respond(untangleAsk("break", all(1)));
    const again = await cache.respond(untangleAsk("break", all(1)));
    expect(first.text).toMatch(/You decide/);
    expect(again.source).toBe("cache");
  });
});

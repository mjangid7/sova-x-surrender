import { describe, expect, it } from "vitest";
import {
  bandOf,
  engine,
  forYou,
  MAX_AGE,
  MIN_AGE,
  ofTheDay,
  pack,
  situations,
  situationStage,
  stageCheckDue,
  stageFromStatus,
  stages,
} from "../src/engine";

describe("content engine data", () => {
  it("matches the schema", () => {
    const result = pack.safeParse(engine);
    expect(
      result.success,
      result.success ? "" : JSON.stringify(result.error.issues.slice(0, 5)),
    ).toBe(true);
  });

  it("every id is unique and every citation resolves", () => {
    const sources = new Set(engine.sources.map((s) => s.id));
    for (const kind of ["questions", "stories", "guides"] as const) {
      const ids = engine[kind].map((i) => i.id);
      expect(new Set(ids).size, kind).toBe(ids.length);
      for (const item of engine[kind])
        for (const s of item.sourceIds) expect(sources.has(s), `${item.id} cites ${s}`).toBe(true);
    }
    for (const y of engine.years)
      for (const s of y.sourceIds) expect(sources.has(s), `year ${y.age} cites ${s}`).toBe(true);
  });

  it("has a profile for every age from 18 to 40", () => {
    expect(engine.years.map((y) => y.age)).toEqual(
      Array.from({ length: MAX_AGE - MIN_AGE + 1 }, (_, i) => MIN_AGE + i),
    );
  });

  it("covers every age and stage with questions, stories and guides", () => {
    for (let age = MIN_AGE; age <= MAX_AGE; age++)
      for (const stage of stages) {
        const where = `age ${age}, ${stage}`;
        expect(forYou(engine.questions, age, stage).length, where).toBeGreaterThanOrEqual(8);
        expect(forYou(engine.stories, age, stage).length, where).toBeGreaterThanOrEqual(2);
        expect(forYou(engine.guides, age, stage).length, where).toBeGreaterThanOrEqual(3);
      }
  });

  it("never scores people or uses a 0 to 100 scale", () => {
    const text = JSON.stringify([engine.questions, engine.stories, engine.guides]);
    expect(text).not.toMatch(/out of 100|\/100\b|score (your|their) partner/i);
  });
});

describe("engine selection", () => {
  it("puts ages in bands", () => {
    expect([18, 21, 22, 26, 30, 35, 40, 50].map(bandOf)).toEqual([
      "spark",
      "spark",
      "bloom",
      "horizon",
      "hearth",
      "grove",
      "grove",
      "grove",
    ]);
  });

  it("guesses the stage from the profile", () => {
    expect(stageFromStatus("single")).toBe("exploring");
    expect(stageFromStatus("engaged")).toBe("settling");
    expect(stageFromStatus("married")).toBe("committed");
  });

  it("asks again after 30 days", () => {
    expect(stageCheckDue(null, "2026-11-16")).toBe(true);
    expect(stageCheckDue("2026-11-01", "2026-11-16")).toBe(false);
    expect(stageCheckDue("2026-10-17", "2026-11-16")).toBe(true);
  });

  it("puts items written for this exact age first", () => {
    const items = [
      { id: "broad", ages: [18, 40] as [number, number], stages: ["dating" as const] },
      { id: "exact", ages: [24, 24] as [number, number], stages: ["dating" as const] },
      { id: "other", ages: [24, 24] as [number, number], stages: ["committed" as const] },
    ];
    expect(forYou(items, 24, "dating").map((i) => i.id)).toEqual(["exact", "broad"]);
  });

  it("keeps the item of the day stable and skips seen ones", () => {
    const items = [{ id: "a" }, { id: "b" }, { id: "c" }];
    expect(ofTheDay(items, "2026-11-16")).toEqual(ofTheDay(items, "2026-11-16"));
    expect(ofTheDay(items, "2026-11-16", ["a", "b"])?.id).toBe("c");
  });
});

describe("situations", () => {
  it("gives every situation its own questions and guides at every age it covers", () => {
    for (const situation of situations)
      for (let age = 22; age <= MAX_AGE; age++) {
        const stage = situationStage[situation];
        const own = (items: { situations?: readonly string[] | undefined }[]) =>
          items.filter((i) => i.situations?.includes(situation)).length;
        const where = `${situation}, ${age}`;
        expect(
          own(forYou(engine.questions, age, stage, { situation })),
          where,
        ).toBeGreaterThanOrEqual(4);
        expect(own(forYou(engine.guides, age, stage, { situation })), where).toBeGreaterThanOrEqual(
          1,
        );
      }
  });

  it("keeps situation items away from other situations and from people without them", () => {
    const leaked = forYou(engine.questions, 30, "exploring", { situation: "single" }).filter(
      (q) => q.situations && !q.situations.includes("single"),
    );
    expect(leaked).toEqual([]);
    expect(forYou(engine.questions, 30, "exploring").some((q) => q.situations)).toBe(false);
  });

  it("shows parenting items only to people with children, and puts the situation first", () => {
    const without = forYou(engine.guides, 32, "exploring", { situation: "divorced" });
    const withKids = forYou(engine.guides, 32, "exploring", { situation: "divorced", kids: true });
    expect(without.some((g) => g.withKids)).toBe(false);
    expect(withKids.some((g) => g.withKids)).toBe(true);
    expect(withKids[0]?.situations).toContain("divorced");
  });
});

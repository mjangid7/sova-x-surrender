import { describe, expect, it } from "vitest";
import {
  engine,
  forYou,
  MAX_AGE,
  MIN_AGE,
  situations,
  situationStage,
  stages,
  type Situation,
  type Stage,
} from "@surrender/shared/engine";
import { checkupFor, results, toWork } from "../src/learn/checkups";
import { genders, growthLesson, growthLessons, principleNotes } from "../src/learn/growth";
import {
  coachTip,
  focusFor,
  lean,
  lessonOfTheDay,
  lessonsFor,
  orderTools,
  quickTilesFor,
  startersFor,
  type Me,
} from "../src/learn/personal";

const DAY = "2026-11-18";
const defaultSituation: Record<Stage, Situation> = {
  exploring: "single",
  dating: "dating",
  settling: "engaged",
  committed: "married",
};
const me = (over: Partial<Me> = {}): Me => ({
  situation: defaultSituation[over.stage ?? "dating"],
  gender: "man",
  age: 26,
  stage: "dating",
  restarting: false,
  kids: false,
  ...over,
});
const colors = { rose: "#r", sky: "#s", gold: "#g", jade: "#j" };

describe("growth lessons", () => {
  it("have unique ids and complete, sourced text", () => {
    expect(new Set(growthLessons.map((l) => l.id)).size).toBe(growthLessons.length);
    for (const l of growthLessons) {
      expect(l.ages[0]).toBeLessThanOrEqual(l.ages[1]);
      expect(l.ages[0]).toBeGreaterThanOrEqual(MIN_AGE);
      expect(l.ages[1]).toBeLessThanOrEqual(MAX_AGE);
      expect(l.stages.length).toBeGreaterThan(0);
      for (const key of [
        "title",
        "hook",
        "insight",
        "why",
        "tryThis",
        "say",
        "ask",
        "tip",
        "source",
      ] as const)
        expect(l[key].trim().length, `${l.id}.${key}`).toBeGreaterThan(3);
      expect(growthLesson(l.id)).toBe(l);
    }
  });

  it("cover every gender, age and stage with gendered and shared lessons", () => {
    for (const gender of genders)
      for (let age = MIN_AGE; age <= MAX_AGE; age++)
        for (const stage of stages) {
          const where = `${gender}, ${age}, ${stage}`;
          const { mine, everyone, other } = lessonsFor(me({ gender, age, stage }));
          expect(mine.length, where).toBeGreaterThanOrEqual(3);
          expect(everyone.length, where).toBeGreaterThanOrEqual(3);
          expect(other.length, where).toBeGreaterThanOrEqual(2);
          expect(mine.every((l) => l.for === (gender === "man" ? "men" : "women"))).toBe(true);
        }
  });

  it("gives someone who prefers not to say only the shared lessons", () => {
    const lessons = lessonsFor(me({ gender: null }));
    expect(lessons.mine).toEqual([]);
    expect(lessons.other).toEqual([]);
    expect(lessons.everyone.length).toBeGreaterThan(0);
    expect(focusFor(me({ gender: null }))).toEqual([]);
  });

  it("follows the stage: no in-law or home lessons for a single person", () => {
    for (const gender of genders) {
      const { mine, everyone } = lessonsFor(me({ gender, stage: "exploring" }));
      for (const l of [...mine, ...everyone]) {
        expect(l.stages).toContain("exploring");
        expect(["inlaws", "home"]).not.toContain(l.topic);
      }
    }
  });

  it("follows age: fertility facts only from 30", () => {
    const at25 = lessonsFor(me({ gender: "woman", age: 25, stage: "committed" })).mine;
    const at33 = lessonsFor(me({ gender: "woman", age: 33, stage: "committed" })).mine;
    expect(at25.map((l) => l.id)).not.toContain("w-fertility-facts");
    expect(at33.map((l) => l.id)).toContain("w-fertility-facts");
  });

  it("puts starting-again lessons first after a separation", () => {
    const { mine } = lessonsFor(
      me({ gender: "woman", age: 32, stage: "exploring", restarting: true }),
    );
    expect(mine[0]?.restart).toBe(true);
  });

  it("has a note on all ten principles for men and women", () => {
    for (let p = 1; p <= 10; p++)
      for (const g of genders)
        expect(principleNotes[p]?.[g].length, `${p} ${g}`).toBeGreaterThan(10);
  });
});

describe("today's lesson and coach tip", () => {
  it("is stable for a day and fits the member", () => {
    const m = me({ gender: "woman", age: 29, stage: "settling" });
    const a = lessonOfTheDay(m, DAY);
    expect(a).toBeDefined();
    expect(lessonOfTheDay(m, DAY)).toBe(a);
    expect(a?.stages).toContain("settling");
    expect(["women", "everyone"]).toContain(a?.for);
    expect(coachTip(m, DAY)?.text).toBe(a?.tip);
  });

  it("mixes the member's own lessons with the shared core across days", () => {
    const seen = new Set<string>();
    for (let d = 1; d <= 30; d++)
      seen.add(lessonOfTheDay(me(), `2026-11-${String(d).padStart(2, "0")}`)?.for ?? "");
    expect(seen.has("men")).toBe(true);
    expect(seen.has("everyone")).toBe(true);
    expect(seen.has("women")).toBe(false);
  });

  it("skips lessons already being tried when there are others", () => {
    const m = me();
    const first = lessonOfTheDay(m, DAY);
    const next = lessonOfTheDay(m, DAY, first ? [first.id] : []);
    expect(next?.id).not.toBe(first?.id);
  });
});

describe("the feed leans by gender without hiding anything", () => {
  it("keeps exactly the same items, reordered", () => {
    for (const stage of stages as readonly Stage[]) {
      const base = forYou(engine.questions, 24, stage);
      const leaned = lean(base, me({ stage }));
      expect([...leaned].sort((a, b) => a.id.localeCompare(b.id))).toEqual(
        [...base].sort((a, b) => a.id.localeCompare(b.id)),
      );
    }
  });

  it("moves focus topics up and leaves the order alone without a gender", () => {
    const base = forYou(engine.questions, 27, "committed");
    expect(lean(base, me({ gender: null, stage: "committed" }))).toEqual(base);
    const focus = focusFor(me({ gender: "woman", stage: "committed" }));
    const position = (list: typeof base) =>
      list.slice(0, 10).filter((q) => focus.includes(q.topic)).length;
    expect(
      position(lean(base, me({ gender: "woman", stage: "committed" }))),
    ).toBeGreaterThanOrEqual(position(base));
  });
});

describe("options", () => {
  it("gives four starters for every gender and stage", () => {
    for (const gender of [...genders, null])
      for (const stage of stages) expect(startersFor(me({ gender, stage }))).toHaveLength(4);
  });

  it("orders coach tools by stage and gender, never dropping one", () => {
    const tools = [
      "calm",
      "clarity",
      "reply",
      "vent",
      "second",
      "lenses",
      "import",
      "counsellors",
    ].map((id) => ({ id }));
    const forMen = orderTools(tools, me({ stage: "committed" }));
    expect(forMen).toHaveLength(tools.length);
    expect(forMen[1]?.id).toBe("vent");
    expect(orderTools(tools, me({ gender: "woman", stage: "exploring" }))[1]?.id).toBe("clarity");
    expect(orderTools(tools, me({ gender: null, stage: "exploring" }))[0]?.id).toBe("reply");
  });

  it("picks quick tiles that fit: my cycle for women, no cycle care for single men", () => {
    const labels = (m: Me) => quickTilesFor(m, colors).map((t) => t.label);
    expect(labels(me({ gender: "woman", stage: "exploring" }))).toContain("My cycle");
    expect(labels(me({ gender: "man", stage: "exploring" }))).not.toContain("Cycle care");
    expect(labels(me({ gender: "man", stage: "committed" }))).toContain("Cycle care");
    expect(labels(me({ stage: "exploring" }))).toContain("Calm down");
    for (const gender of [...genders, null])
      for (const stage of stages)
        expect(quickTilesFor(me({ gender, stage }), colors)).toHaveLength(4);
  });
});

describe("situations", () => {
  it("give every situation, gender and age gendered and shared lessons", () => {
    for (const situation of situations)
      for (const gender of [...genders, null])
        for (let age = 22; age <= MAX_AGE; age++) {
          const m = me({ gender, age, situation, stage: situationStage[situation] });
          const { mine, everyone } = lessonsFor(m);
          if (gender)
            expect(mine.length, `${situation} ${gender} ${age}`).toBeGreaterThanOrEqual(2);
          expect(everyone.length, `${situation} ${age}`).toBeGreaterThanOrEqual(3);
          for (const l of [...mine, ...everyone])
            if (l.situations) expect(l.situations).toContain(situation);
        }
  });

  it("put situation lessons first", () => {
    const widowed = lessonsFor(me({ situation: "widowed", stage: "exploring", age: 34 }));
    expect(widowed.everyone[0]?.id).toBe("e-grief-waves");
    const single = lessonsFor(me({ situation: "single", stage: "exploring" }));
    expect(single.everyone.map((l) => l.id)).not.toContain("e-grief-waves");
  });

  it("start Talk with situation and children starters", () => {
    const divorcedParent = startersFor(
      me({ situation: "divorced", stage: "exploring", kids: true, restarting: true }),
    );
    expect(divorcedParent[0]).toMatch(/handover/);
    expect(divorcedParent).toHaveLength(4);
    for (const situation of situations)
      for (const kids of [true, false])
        expect(startersFor(me({ situation, stage: situationStage[situation], kids }))).toHaveLength(
          4,
        );
  });

  it("only give partner tiles to people with a partner", () => {
    const labels = (m: Me) => quickTilesFor(m, colors).map((t) => t.label);
    expect(
      labels(me({ gender: "man", situation: "matchmaking", stage: "settling" })),
    ).not.toContain("Cycle care");
    expect(labels(me({ situation: "complicated", stage: "dating" }))).not.toContain("Hard day");
    expect(labels(me({ situation: "married", stage: "committed" }))).toContain("Hard day");
    expect(labels(me({ situation: "divorced", stage: "exploring" }))).toContain("Check-up");
  });

  it("have a check-up of six questions for every situation, with advice for low scores", () => {
    for (const situation of situations) {
      const qs = checkupFor(situation);
      expect(qs.length, situation).toBe(6);
      expect(new Set(qs.map((q) => q.id)).size).toBe(qs.length);
      for (const q of qs) {
        expect(q.options.map((o) => o.score)).toEqual([2, 1, 0]);
        expect(q.advice.length).toBeGreaterThan(10);
      }
    }
  });

  it("rank check-up results from most in need of care", () => {
    const answers = Object.fromEntries(checkupFor("separated").map((q, i) => [q.id, i % 3]));
    const list = results("separated", answers);
    expect(list[0]?.score).toBe(0);
    expect(toWork(list).every((r) => r.score < 2)).toBe(true);
  });
});

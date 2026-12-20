import { describe, expect, it } from "vitest";
import { engine, forYou } from "@surrender/shared/engine";
import { growthLesson } from "../src/learn/growth";
import { needInfo, needs, needStarters, plan, read, type Signal } from "../src/learn/insight";

const DAY = "2026-11-18";
const stories = forYou(engine.stories, 27, "exploring");
const guides = forYou(engine.guides, 27, "exploring");
const lessonIds = needs.flatMap((n) => needInfo[n].lessons);
const planFor = (signals: Signal[]) =>
  plan({ reading: read(signals, DAY), day: DAY, stories, guides, lessonIds });

describe("reading signals into needs", () => {
  it("finds nothing when there is nothing to go on", () => {
    expect(read([], DAY).needs).toEqual([]);
    expect(planFor([]).focus).toBeNull();
  });

  it("reads stress from a check-in note, with evidence in plain words", () => {
    const r = read(
      [{ day: DAY, source: "checkin", mood: 2, text: "Work. Totally overwhelmed" }],
      DAY,
    );
    expect(r.needs[0]?.id).toBe("stress");
    expect(r.needs[0]?.evidence.join(" ")).toMatch(/mentioned/);
    expect(r.mentioned.stress).toBeTruthy();
  });

  it("reads low mood from several low check-ins", () => {
    const signals: Signal[] = [1, 2, 3].map((d) => ({
      day: `2026-11-1${5 + d - 1}`,
      source: "checkin",
      mood: 1,
    }));
    expect(read(signals, DAY).needs[0]?.id).toBe("lowMood");
  });

  it("puts a crisis first, and the plan shows support instead of picks", () => {
    const p = planFor([
      { day: DAY, source: "checkin", mood: 1, text: "work is bad and I don't want to live" },
    ]);
    expect(p.crisis).toBe(true);
    expect(p.story).toBeUndefined();
    expect(p.followUps).toEqual([]);
  });

  it("uses check-up scores, and quick checks show when things ease", () => {
    const base: Signal[] = [{ day: DAY, source: "checkup", question: "div-kindness", score: 0 }];
    expect(read(base, DAY).needs[0]?.id).toBe("selfWorth");
    const better = read(
      [
        ...base,
        { day: "2026-11-16", source: "quick", need: "selfWorth", score: 0 },
        { day: "2026-11-17", source: "quick", need: "selfWorth", score: 2 },
      ],
      DAY,
    );
    expect(better.needs.find((n) => n.id === "selfWorth")?.trend).toBe("easing");
  });

  it("forgets old signals and weighs words on good days lightly", () => {
    expect(
      read([{ day: "2026-10-01", source: "checkin", text: "so stressed" }], DAY).needs,
    ).toEqual([]);
    const good = read([{ day: DAY, source: "checkin", mood: 5, text: "work" }], DAY);
    expect(good.needs).toEqual([]);
  });

  it("understands Hinglish", () => {
    expect(
      read([{ day: DAY, source: "answer", text: "ghar pe roz jhagda hota hai" }], DAY).needs[0]?.id,
    ).toBe("conflict");
  });
});

describe("plans", () => {
  it("pick stories and guides on the need's topics, a lesson, follow-ups in the member's words, and nudges", () => {
    const p = planFor([
      { day: DAY, source: "checkin", mood: 2, text: "Feeling so lonely, no friends here" },
    ]);
    expect(p.focus?.id).toBe("loneliness");
    if (p.story) expect(needInfo.loneliness.topics).toContain(p.story.topic);
    expect(p.lessonId && growthLesson(p.lessonId)).toBeTruthy();
    expect(p.followUps.length).toBeGreaterThan(0);
    expect(p.quick?.need).toBe("loneliness");
    expect(p.nudges.length).toBeGreaterThan(0);
    expect(p.boost).toContain("friends");
  });

  it("quote the member's own word in follow-ups when there is one", () => {
    const p = planFor([{ day: DAY, source: "checkin", mood: 2, text: "deadline stress again" }]);
    expect(p.followUps[0]?.text).toMatch(/You mentioned (deadline|stress)/);
    expect(p.followUps.every((f) => !f.text.includes("{thing}"))).toBe(true);
  });

  it("every need has lessons that exist, a quick check and a starter", () => {
    for (const n of needs) {
      for (const id of needInfo[n].lessons) expect(growthLesson(id), `${n} ${id}`).toBeDefined();
      expect(needInfo[n].quick.options).toHaveLength(3);
      if (n !== "crisis") {
        expect(needInfo[n].words.length).toBeGreaterThan(3);
        const starters = needStarters({
          needs: [{ id: n, weight: 3, evidence: [], trend: "steady" }],
          mentioned: {},
        });
        expect(starters, n).toHaveLength(1);
      }
    }
  });
});

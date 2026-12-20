import { describe, expect, it } from "vitest";
import { dayOffset, daysBetween } from "../src/lib/dates";
import { visitsLeft, cyclePhase } from "../src/member/content";
import { oneThing, profileFrom, questions } from "../src/learn/questionnaire";
import { practiceFeedback, stories, storyOfTheDay, tracks } from "../src/learn/stories";
import { rewrite, tagsFor, temperatureOf } from "../src/lib/cooling";
import { initialMemberState, sanitizeMemberState } from "../src/member/state";

describe("cooling-off", () => {
  it("tags blame, generalising and contempt, and leaves a calm line alone", () => {
    const ids = tagsFor("You always do this, it's ridiculous").map((t) => t.id);
    expect(ids).toEqual(expect.arrayContaining(["general", "blame", "contempt"]));
    expect(tagsFor("I felt left out at dinner yesterday")).toEqual([]);
  });

  it("rates temperature from tags and shouting", () => {
    expect(temperatureOf("Can we talk after dinner?")).toBe("calm");
    expect(temperatureOf("You never call when you're late")).toBe("simmering");
    expect(temperatureOf("You NEVER listen, it's ridiculous!")).toBe("flooded");
  });

  it("offers an I-statement and drops the insult", () => {
    const calmer = rewrite("You are so lazy, you never help in the kitchen!");
    expect(calmer.startsWith("I'm feeling")).toBe(true);
    expect(calmer).not.toMatch(/lazy/);
    expect(calmer).toMatch(/housework/);
  });
});

describe("member content helpers", () => {
  it("counts days and finds the cycle phase", () => {
    expect(daysBetween("2026-01-01", dayOffset(10, "2026-01-01"))).toBe(10);
    expect(cyclePhase(12).name).toBe("Follicular");
    expect(cyclePhase(1).name).toBe("Menstrual");
  });

  it("estimates visits left and never shows zero", () => {
    expect(visitsLeft({ id: "x", name: "M", age: 62, perYear: 6, city: "" })).toBe(108);
    expect(visitsLeft({ id: "y", name: "N", age: 90, perYear: 2, city: "" })).toBe(1);
  });

  it("builds a love profile from the most common answer in each part", () => {
    const p = profileFrom({
      quiet: "lastseen",
      "late-fight": "breakfast",
      "rough-week": "tap",
      "weekend-away": "left-out",
      birthday: "day",
      salary: "parents",
      welcome: "listen",
      "whats-wrong": "later",
      thanks: "done",
      honesty: 4,
      load: 0,
    });
    expect(p.attachment).toBe("anxious");
    expect(p.conflict).toBe("reflective");
    expect(p.money).toBe("family");
    expect(["acts", "time"]).toContain(p.language);
    expect(p.areas[0]).toBe(1);
    expect(p.areas[3]).toBe(0.2);
    expect(p.areas[1]).toBe(0.5);
  });

  it("gives every questionnaire answer its own meaning", () => {
    for (const q of questions) {
      if (q.kind === "scale") continue;
      const labels = q.options.map((o) => o.label);
      expect(new Set(labels).size).toBe(labels.length);
    }
  });

  it("suggests one thing from the biggest difference", () => {
    const me = profileFrom({ "rough-week": "tap", thanks: "done" });
    expect(oneThing(me, { ...me, language: "time" }, "your partner")).toMatch(/time together/);
  });
});

describe("coach stories", () => {
  it("has six stories in every track, each with a lesson and a practice", () => {
    for (const t of tracks) expect(stories.filter((s) => s.track === t.id)).toHaveLength(6);
    const ids = new Set(stories.map((s) => s.id));
    expect(ids.size).toBe(stories.length);
    for (const s of stories) {
      expect(s.frames.length).toBeGreaterThanOrEqual(3);
      for (const f of s.frames) expect(f.caption.length).toBeGreaterThan(0);
      expect(s.lesson.meant).not.toBe("");
      expect(s.practice.line).not.toBe("");
    }
  });

  it("picks the same story all day", () => {
    expect(storyOfTheDay("2026-11-16").id).toBe(storyOfTheDay("2026-11-16").id);
    expect(storyOfTheDay("2026-11-16").id).not.toBe(storyOfTheDay("2026-11-17").id);
  });

  it("spots turning toward and defending in practice replies", () => {
    const good = practiceFeedback(
      "Sorry, that sounds frustrating. What happened with your manager?",
    );
    expect(good.good).toEqual(
      expect.arrayContaining(["Asked a question", "Owned it", "Named their feeling"]),
    );
    expect(good.watch).toEqual([]);
    const bad = practiceFeedback("You always overreact, but I was busy");
    expect(bad.watch).toEqual(expect.arrayContaining(["Always or never", "Dismissing"]));
  });
});

describe("member state", () => {
  it("starts empty, with no sample seeding and sharing default-off", () => {
    const s = initialMemberState();
    expect(s.practiceDays).toEqual([]);
    expect(s.people).toEqual([]);
    expect(s.storiesRead).toEqual([]);
    expect(s.goal).toBeNull();
    expect(s.cycle.share).toEqual({ phase: false, cues: false, symptoms: false });
  });

  it("migrates a version-1 preview save, dropping sample-derived fields", () => {
    const s = sanitizeMemberState({
      version: 1,
      gender: "woman",
      checkups: { single: { at: "2026-12-01", answers: { a: 3 } } },
      vault: [{ id: "v1" }],
      circles: [{ id: "c1" }],
      questionAnswer: "sample",
      partnerAnswered: true,
      deck: { i1: "yes" },
    }) as unknown as Record<string, unknown>;
    expect(s.version).toBe(2);
    expect(s.gender).toBe("woman");
    expect(s.checkups).toEqual({ single: { at: "2026-12-01", answers: { a: 3 } } });
    for (const k of ["vault", "circles", "questionAnswer", "partnerAnswered", "deck"])
      expect(k in s).toBe(false);
  });

  it("falls back to empty defaults for junk documents", () => {
    expect(sanitizeMemberState(null)).toEqual(initialMemberState());
    expect(sanitizeMemberState("nope").gender).toBeNull();
  });
});

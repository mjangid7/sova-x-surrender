import { describe, expect, it } from "vitest";
import { profileOf, visitsLeft, cyclePhase, dayOffset, daysBetween } from "../src/preview/content";
import { rewrite, tagsFor, temperatureOf } from "../src/preview/cooling";

describe("preview cooling-off", () => {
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

describe("preview content helpers", () => {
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
    const answers = ["anxious", "anxious", "secure", "time", "time", "reflective", "direct"];
    expect(profileOf(answers)).toEqual({
      attachment: "anxious",
      language: "time",
      conflict: "reflective",
    });
  });
});

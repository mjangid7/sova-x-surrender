import { describe, expect, it } from "vitest";
import {
  ageOn,
  lessonSections,
  expectationAnswer,
  expectationAreas,
  profileInput,
  waitlistSignup,
} from "../src/index";

describe("ageOn", () => {
  it("counts whole years and respects the birthday", () => {
    expect(ageOn("2000-06-15", new Date("2018-06-14T12:00:00Z"))).toBe(17);
    expect(ageOn("2000-06-15", new Date("2018-06-15T12:00:00Z"))).toBe(18);
  });
});

describe("profileInput", () => {
  const valid = {
    display_name: "Asha",
    date_of_birth: "1995-03-02",
    relationship_status: "married",
    language: "en",
    reminder_time: "21:30",
    timezone: "Asia/Kolkata",
  } as const;

  it("accepts a valid adult profile", () => {
    expect(profileInput.safeParse(valid).success).toBe(true);
  });

  it("rejects a member under 18", () => {
    const year = new Date().getUTCFullYear() - 17;
    const result = profileInput.safeParse({ ...valid, date_of_birth: `${year}-01-01` });
    expect(result.success).toBe(false);
  });

  it("rejects a malformed reminder time", () => {
    expect(profileInput.safeParse({ ...valid, reminder_time: "9pm" }).success).toBe(false);
  });
});

describe("expectations", () => {
  const member_id = "4f1c1d1e-8a5b-4c1f-9a7e-2b3c4d5e6f70";

  it("has the seven areas from the curriculum", () => {
    expect(expectationAreas).toHaveLength(7);
  });

  it("needs a stance for led areas and words for emotional needs", () => {
    const ok = (v: object) =>
      expectationAnswer.safeParse({ member_id, non_negotiable: false, note: null, ...v }).success;
    expect(ok({ area: "money", stance: "shared" })).toBe(true);
    expect(ok({ area: "money", stance: "described" })).toBe(false);
    expect(
      ok({ area: "emotional_needs", stance: "described", note: "Space first, then talk" }),
    ).toBe(true);
    expect(ok({ area: "emotional_needs", stance: "shared" })).toBe(false);
  });
});

describe("waitlistSignup", () => {
  const base = {
    age: 27,
    city: "Pune",
    gender: "woman",
    headline_variant: "a",
    invited_by: null,
  } as const;

  it("accepts an email or an Indian mobile number", () => {
    expect(waitlistSignup.safeParse({ ...base, contact: "a@example.com" }).success).toBe(true);
    expect(waitlistSignup.safeParse({ ...base, contact: "+919876543210" }).success).toBe(true);
  });

  it("rejects other contacts and minors", () => {
    expect(waitlistSignup.safeParse({ ...base, contact: "12345" }).success).toBe(false);
    expect(waitlistSignup.safeParse({ ...base, contact: "a@example.com", age: 16 }).success).toBe(
      false,
    );
  });
});

describe("lessonSections", () => {
  it("splits a lesson into an intro and headed sections", () => {
    const body = "Intro text.\n\n## In everyday life\nAn example.\n\n## Try this\nThe exercise.";
    expect(lessonSections(body)).toEqual([
      { heading: null, text: "Intro text." },
      { heading: "In everyday life", text: "An example." },
      { heading: "Try this", text: "The exercise." },
    ]);
  });
});

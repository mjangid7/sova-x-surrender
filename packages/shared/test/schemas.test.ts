import { describe, expect, it } from "vitest";
import {
  ageOn,
  consentChange,
  consentGranteeForScope,
  consentScopes,
  isConsentGranted,
  toggleableConsentScopes,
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

describe("consent ledger contract", () => {
  it("defaults every scope off when there is no ledger row", () => {
    for (const scope of consentScopes) expect(isConsentGranted([], scope)).toBe(false);
  });

  it("reads the latest state per scope and grantee", () => {
    const row = {
      id: "4f1c1d1e-8a5b-4c1f-9a7e-2b3c4d5e6f70",
      scope: "family_share_link" as const,
      granteeType: "family" as const,
      granteeId: "4f1c1d1e-8a5b-4c1f-9a7e-2b3c4d5e6f71",
      action: "granted" as const,
      version: "2026-11",
      source: "match_family_link" as const,
      createdAt: "2026-12-20T00:00:00.000Z",
      granted: true,
    };
    expect(isConsentGranted([row], "family_share_link", row.granteeId)).toBe(true);
    expect(isConsentGranted([row], "family_share_link")).toBe(false);
    expect(isConsentGranted([{ ...row, granted: false }], "family_share_link", row.granteeId)).toBe(
      false,
    );
  });

  it("keeps privacy/terms out of the settings toggles and maps grantees", () => {
    expect(toggleableConsentScopes).not.toContain("privacy_terms");
    expect(consentGranteeForScope.privacy_terms).toBe("sova");
    expect(consentGranteeForScope.partner_coach_cues).toBe("partner_coach");
    expect(consentChange.parse({})).toMatchObject({ version: "2026-11", source: "settings" });
    expect(consentChange.safeParse({ source: "made_up" }).success).toBe(false);
  });
});

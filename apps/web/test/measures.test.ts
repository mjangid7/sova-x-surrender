import { describe, expect, it } from "vitest";
import { formatMeasure, gate1Measures } from "../lib/measures";

describe("gate1Measures", () => {
  it("computes the five measures against their pass marks", () => {
    const rows = gate1Measures({
      signups: 1200,
      quiz_starts: 1000,
      quiz_completions: 650,
      partnered_signups: 500,
      partnered_who_invited: 100,
      invites_sent: 120,
      invited_signups: 60,
      women: 400,
    });
    expect(rows.map((r) => [r.key, r.passing])).toEqual([
      ["signups", true],
      ["quizCompletion", true],
      ["partneredInvite", false],
      ["invitedSignup", true],
      ["women", false],
    ]);
  });

  it("shows no ratio before there is anything to divide by", () => {
    const rows = gate1Measures({
      signups: 0,
      quiz_starts: 0,
      quiz_completions: 0,
      partnered_signups: 0,
      partnered_who_invited: 0,
      invites_sent: 0,
      invited_signups: 0,
      women: 0,
    });
    expect(rows.find((r) => r.key === "women")?.value).toBeNull();
    expect(rows.every((r) => !r.passing)).toBe(true);
    expect(formatMeasure(null, "ratio")).toBe("–");
    expect(formatMeasure(0.333, "ratio")).toBe("33%");
  });
});

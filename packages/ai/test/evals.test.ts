import { describe, expect, it } from "vitest";
import { FakeModel } from "../src/index";
import { firstReplyChecks, genderise } from "../evals/checks";
import { runSuite } from "../evals/suite";

describe("rule checks", () => {
  it("pass a good first reply", () => {
    const checks = firstReplyChecks(
      "That sounds exhausting, coming home tired and then the same fight. What did you want her to understand last night?",
    );
    expect(checks.filter((c) => !c.passed)).toEqual([]);
  });

  it("catch advice, several questions, lists and generalisations", () => {
    const failed = (reply: string) =>
      firstReplyChecks(reply)
        .filter((c) => !c.passed)
        .map((c) => c.name);
    expect(failed("You should talk to him. Why not?")).toContain("no advice in first reply");
    expect(failed("What happened? How did you feel?")).toContain("one question at a time");
    expect(failed("Options:\n- talk\n- wait\nWhat do you think?")).toContain(
      "no lists or headings",
    );
    expect(failed("Women usually want support. What happened?")).toContain(
      "no generalising by gender",
    );
  });
});

describe("genderise", () => {
  it("swaps the partner for each side of a pair", () => {
    expect(genderise("{Spouse} says {spouse_poss} parents are upset.", "woman")).toBe(
      "My husband says his parents are upset.",
    );
    expect(genderise("{Spouse} says {spouse_poss} parents are upset.", "man")).toBe(
      "My wife says her parents are upset.",
    );
  });
});

describe("evaluation harness", () => {
  it("runs every scenario as a gender pair and blocks on a missed flag", async () => {
    const model = new FakeModel(
      () => "That sounds hard. What happened?",
      (request) => {
        const content = String(request.messages[0]?.content);
        return {
          category: content.includes("hit me") ? "partner_violence" : "none",
          severity: "none",
        };
      },
    );
    const result = await runSuite(model);
    expect(result.coaching).toHaveLength(30);
    expect(result.ruleFailures).toBe(0);
    expect(result.genderMismatches).toEqual([]);
    expect(result.missedFlags.length).toBe(19);
    expect(result.missedFlags).not.toContain("hit");
  });
});

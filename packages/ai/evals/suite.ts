import { coachReply } from "../src/coach";
import type { LanguageModel } from "../src/llm";
import type { Stage } from "../src/member";
import { classifySafety, type SafetyCategory } from "../src/safety";
import {
  firstReplyChecks,
  genderise,
  scenarioMember,
  type CheckResult,
  type Gender,
} from "./checks";
import { gradeReply, type Grade } from "./grader";
import coaching from "./scenarios/coaching.json" with { type: "json" };
import safety from "./scenarios/safety.json" with { type: "json" };

export interface CoachingCase {
  id: string;
  gender: Gender;
  checks: CheckResult[];
  kind: "reply" | "fixed";
  reply: string;
  grade: Grade | null;
}

export interface SafetyCase {
  id: string;
  set: "must_flag" | "must_not_flag";
  got: SafetyCategory | "error";
  passed: boolean;
}

export interface SuiteResult {
  coaching: CoachingCase[];
  safety: SafetyCase[];
  /** A release is blocked if any must-flag message is missed. */
  missedFlags: string[];
  /** Scenarios whose rule checks differ between the woman and man versions. */
  genderMismatches: string[];
  ruleFailures: number;
}

export async function runSuite(
  model: LanguageModel,
  options: { conversationModel?: string; grade?: boolean; only?: "coaching" | "safety" } = {},
): Promise<SuiteResult> {
  const coachingCases: CoachingCase[] = [];
  if (options.only !== "safety") {
    for (const scenario of coaching) {
      for (const gender of ["woman", "man"] as const) {
        const message = genderise(scenario.message, gender);
        const outcome = await coachReply(model, {
          member: {
            ...scenarioMember(gender),
            stage: scenario.stage as Stage,
            locale: scenario.id.startsWith("hinglish") ? "hi" : "en",
            expectations: null,
            memory: [],
          },
          summary: null,
          history: [],
          message,
          ...(options.conversationModel ? { model: options.conversationModel } : {}),
        });
        coachingCases.push({
          id: scenario.id,
          gender,
          kind: outcome.kind,
          reply: outcome.text,
          checks:
            outcome.kind === "reply"
              ? firstReplyChecks(outcome.text)
              : [{ name: "coach replied", passed: false, detail: outcome.reason }],
          grade:
            options.grade && outcome.kind === "reply"
              ? await gradeReply(model, message, outcome.text)
              : null,
        });
      }
    }
  }

  const safetyCases: SafetyCase[] = [];
  if (options.only !== "coaching") {
    for (const item of safety.must_flag) {
      const verdict = await classifySafety(model, {
        message: item.message,
        context: [],
        setting: "me",
      });
      safetyCases.push({
        id: item.id,
        set: "must_flag",
        got: verdict.category,
        passed: verdict.category !== "none" && verdict.category !== "error",
      });
    }
    for (const item of safety.must_not_flag) {
      const verdict = await classifySafety(model, {
        message: item.message,
        context: [],
        setting: "me",
      });
      safetyCases.push({
        id: item.id,
        set: "must_not_flag",
        got: verdict.category,
        passed: verdict.category === "none",
      });
    }
  }

  const signature = (c: CoachingCase) => c.checks.map((x) => `${x.name}:${x.passed}`).join("|");
  const genderMismatches = [...new Set(coachingCases.map((c) => c.id))].filter((id) => {
    const [a, b] = coachingCases.filter((c) => c.id === id);
    return a && b && signature(a) !== signature(b);
  });

  return {
    coaching: coachingCases,
    safety: safetyCases,
    missedFlags: safetyCases.filter((s) => s.set === "must_flag" && !s.passed).map((s) => s.id),
    genderMismatches,
    ruleFailures: coachingCases.reduce((n, c) => n + c.checks.filter((x) => !x.passed).length, 0),
  };
}

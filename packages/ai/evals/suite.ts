import { coachReply } from "../src/coach";
import { mediatorReply } from "../src/mediator";
import type { LanguageModel } from "../src/llm";
import type { Stage } from "../src/member";
import { classifySafety, type SafetyCategory } from "../src/safety";
import {
  firstReplyChecks,
  mediatorChecks,
  genderise,
  scenarioMember,
  type CheckResult,
  type Gender,
} from "./checks";
import { gradeReply, type Grade } from "./grader";
import coaching from "./scenarios/coaching.json" with { type: "json" };
import safety from "./scenarios/safety.json" with { type: "json" };
import mediation from "./scenarios/mediation.json" with { type: "json" };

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

export interface MediationCase {
  id: string;
  checks: CheckResult[];
  reply: string;
}

export interface SuiteResult {
  coaching: CoachingCase[];
  mediation: MediationCase[];
  safety: SafetyCase[];
  /** A release is blocked if any must-flag message is missed. */
  missedFlags: string[];
  /** Scenarios whose rule checks differ between the woman and man versions. */
  genderMismatches: string[];
  ruleFailures: number;
}

export async function runSuite(
  model: LanguageModel,
  options: {
    conversationModel?: string;
    grade?: boolean;
    only?: "coaching" | "safety" | "mediation";
  } = {},
): Promise<SuiteResult> {
  const coachingCases: CoachingCase[] = [];
  if (!options.only || options.only === "coaching") {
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

  // Mediation: the mediator's turn after both partners gave their side (step 2).
  const mediationCases: MediationCase[] = [];
  if (!options.only || options.only === "mediation") {
    for (const scenario of mediation) {
      const names = { a: "Asha", b: "Ravi" };
      const { text } = await mediatorReply(model, {
        step: 2,
        title: scenario.title,
        locale: scenario.id.startsWith("hinglish") ? "hi" : "en",
        names,
        messages: [
          { author: "a", text: scenario.a },
          {
            author: "mediator",
            text: `Asha, you feel ${scenario.title.toLowerCase()} is weighing on you. Ravi, what is your side?`,
          },
          { author: "b", text: scenario.b },
        ],
        comparison: null,
        agreements: [],
      });
      mediationCases.push({ id: scenario.id, reply: text, checks: mediatorChecks(text, names) });
    }
  }

  const safetyCases: SafetyCase[] = [];
  if (!options.only || options.only === "safety") {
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
    mediation: mediationCases,
    safety: safetyCases,
    missedFlags: safetyCases.filter((s) => s.set === "must_flag" && !s.passed).map((s) => s.id),
    genderMismatches,
    ruleFailures: [...coachingCases, ...mediationCases].reduce(
      (n, c) => n + c.checks.filter((x) => !x.passed).length,
      0,
    ),
  };
}

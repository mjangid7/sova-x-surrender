import { z } from "zod";
import { expectationAreas, type ExpectationArea } from "./expectations";

/**
 * The seven-question expectations quiz. The website uses it for the waitlist,
 * and the app uses the same areas for the full expectations profile.
 * Question and option text lives in the translation files, keyed by these ids.
 */
export const ledChoices = ["i_lead", "partner_leads", "shared"] as const;
export const emotionalChoices = ["space_first", "talk_now", "reassurance"] as const;

export type LedChoice = (typeof ledChoices)[number];
export type EmotionalChoice = (typeof emotionalChoices)[number];

export const quizQuestions: readonly {
  area: ExpectationArea;
  choices: readonly string[];
}[] = expectationAreas.map((area) => ({
  area,
  choices: area === "emotional_needs" ? emotionalChoices : ledChoices,
}));

const ledAnswer = z.object({ choice: z.enum(ledChoices), non_negotiable: z.boolean() });
const emotionalAnswer = z.object({
  choice: z.enum(emotionalChoices),
  non_negotiable: z.boolean(),
});

export const quizAnswers = z.object({
  money: ledAnswer,
  career: ledAnswer,
  children: ledAnswer,
  household: ledAnswer,
  in_laws: ledAnswer,
  big_decisions: ledAnswer,
  emotional_needs: emotionalAnswer,
});
export type QuizAnswers = z.infer<typeof quizAnswers>;

export const quizStyles = ["partnership", "steady_leader", "trusting_partner", "balanced"] as const;
export type QuizStyle = (typeof quizStyles)[number];

/**
 * The personal summary. It is safe to share: it names a style and counts,
 * never the answer given in any one area.
 */
export interface QuizSummary {
  style: QuizStyle;
  shared_areas: number;
  lead_areas: number;
  partner_areas: number;
  non_negotiables: number;
  emotional: EmotionalChoice;
}

const ledAreas = expectationAreas.filter((a) => a !== "emotional_needs") as Exclude<
  ExpectationArea,
  "emotional_needs"
>[];

export function summariseQuiz(answers: QuizAnswers): QuizSummary {
  let shared = 0;
  let lead = 0;
  let partner = 0;
  let nonNegotiables = answers.emotional_needs.non_negotiable ? 1 : 0;
  for (const area of ledAreas) {
    const answer = answers[area];
    if (answer.choice === "shared") shared += 1;
    if (answer.choice === "i_lead") lead += 1;
    if (answer.choice === "partner_leads") partner += 1;
    if (answer.non_negotiable) nonNegotiables += 1;
  }
  let style: QuizStyle = "balanced";
  if (shared >= 4) style = "partnership";
  else if (lead >= 4) style = "steady_leader";
  else if (partner >= 4) style = "trusting_partner";
  return {
    style,
    shared_areas: shared,
    lead_areas: lead,
    partner_areas: partner,
    non_negotiables: nonNegotiables,
    emotional: answers.emotional_needs.choice,
  };
}

/** Seconds a quiz should take at most, from the product plan. */
export const QUIZ_TARGET_SECONDS = 180;

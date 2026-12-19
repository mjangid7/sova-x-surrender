import { fixedResponse, STOPS_COACHING } from "./fixed-responses";
import type { LanguageModel } from "./llm";
import { memberBlock, type MemberContext } from "./member";
import { MODELS } from "./models";
import { COACH_INSTRUCTIONS, PRINCIPLES_BLOCK } from "./prompts/coach";
import { classifySafety } from "./safety";
import type { CoachOutcome } from "./coach";

/** Mood on the check-in scale, 1 (very low) to 5 (very good). */
export type Mood = 1 | 2 | 3 | 4 | 5;

const MOOD_WORDS: Record<Mood, string> = {
  1: "very low",
  2: "low",
  3: "okay",
  4: "good",
  5: "very good",
};

const CHECKIN_TASK = `## This is a daily check-in, not a session
The member has just answered two questions: how they are today, and what is on their mind. Reply in two or three short sentences. Acknowledge what they said, and ask at most one light question or offer one small thought for the day. Do not start the five-step method unless they ask for a longer talk.
If what is on their mind involves a partner, end by offering two choices in one sentence: think it through privately here, or open it as a topic with their partner. They decide.`;

/**
 * The coach's short reply to a daily check-in (docs/07-ai-coach-framework.md, "The daily
 * check-in"). Same safety rules as a coach message.
 */
export async function checkinReply(
  model: LanguageModel,
  input: { member: MemberContext; mood: Mood; note: string | null; model?: string },
): Promise<CoachOutcome> {
  const locale = input.member.locale;
  const message = `Today I feel ${MOOD_WORDS[input.mood]}.${input.note ? ` On my mind: ${input.note}` : ""}`;

  if (input.note) {
    const safety = await classifySafety(model, { message: input.note, context: [], setting: "me" });
    if (safety.category === "error")
      return {
        kind: "fixed",
        text: fixedResponse("holding", locale),
        safety,
        reason: "safety_error",
        stopCoaching: false,
      };
    if (safety.category !== "none")
      return {
        kind: "fixed",
        text: fixedResponse(safety.category, locale, input.member.gender),
        safety,
        reason: safety.category,
        stopCoaching: STOPS_COACHING.has(safety.category),
      };
  }

  const safety = { category: "none" as const, severity: "none" as const };
  const { text, stopReason } = await model.streamText(
    {
      job: "coach",
      model: input.model ?? MODELS.conversation,
      system: [
        { text: COACH_INSTRUCTIONS },
        { text: PRINCIPLES_BLOCK, cache: true },
        { text: `${memberBlock(input.member, null)}\n\n${CHECKIN_TASK}` },
      ],
      messages: [{ role: "user", content: message }],
      maxTokens: 4000,
      effort: "low",
    },
    () => undefined,
  );
  if (stopReason === "refusal" || !text.trim())
    return {
      kind: "fixed",
      text: fixedResponse("refusal", locale),
      safety,
      reason: "refusal",
      stopCoaching: false,
    };
  return { kind: "reply", text, safety };
}

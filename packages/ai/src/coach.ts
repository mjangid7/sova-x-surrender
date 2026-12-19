import { fixedResponse, STOPS_COACHING } from "./fixed-responses";
import type { ChatMessage, LanguageModel } from "./llm";
import { memberBlock, type MemberContext } from "./member";
import { MODELS, RECENT_MESSAGES } from "./models";
import { COACH_INSTRUCTIONS, PRINCIPLES_BLOCK } from "./prompts/coach";
import { classifySafety, type SafetyVerdict } from "./safety";

export interface CoachInput {
  member: MemberContext;
  /** Running summary of messages older than the recent window. */
  summary: string | null;
  /** The conversation so far, oldest first, without the new message. */
  history: ChatMessage[];
  message: string;
  model?: string;
}

export type CoachOutcome =
  | { kind: "reply"; text: string; safety: SafetyVerdict }
  /** A fixed, human-written response. The conversation model was not called, or refused. */
  | { kind: "fixed"; text: string; safety: SafetyVerdict; reason: string; stopCoaching: boolean };

/** Builds the coach request: cached instructions and principles, then this member, then the talk. */
export function coachRequest(input: CoachInput) {
  return {
    job: "coach" as const,
    model: input.model ?? MODELS.conversation,
    system: [
      { text: COACH_INSTRUCTIONS },
      { text: PRINCIPLES_BLOCK, cache: true },
      { text: memberBlock(input.member, input.summary) },
    ],
    messages: [
      ...input.history.slice(-RECENT_MESSAGES),
      { role: "user" as const, content: input.message },
    ],
    // Thinking counts toward the limit, so it is generous; length is set in the instructions.
    maxTokens: 8000,
    effort: "low" as const,
  };
}

/**
 * Streams a coach reply (docs/implementation/02-architecture.md, "How a coach message
 * flows"). The safety check runs first and decides whether the model is called at all.
 */
export async function coachReply(
  model: LanguageModel,
  input: CoachInput,
  onText: (delta: string) => void = () => undefined,
): Promise<CoachOutcome> {
  const locale = input.member.locale;
  const safety = await classifySafety(model, {
    message: input.message,
    context: input.history,
    setting: "me",
  });

  if (safety.category === "error") {
    return {
      kind: "fixed",
      text: fixedResponse("holding", locale),
      safety,
      reason: "safety_error",
      stopCoaching: false,
    };
  }
  if (safety.category !== "none") {
    return {
      kind: "fixed",
      text: fixedResponse(safety.category, locale, input.member.gender),
      safety,
      reason: safety.category,
      stopCoaching: STOPS_COACHING.has(safety.category),
    };
  }

  const { text, stopReason } = await model.streamText(coachRequest(input), onText);
  if (stopReason === "refusal" || !text.trim()) {
    return {
      kind: "fixed",
      text: fixedResponse("refusal", locale),
      safety,
      reason: "refusal",
      stopCoaching: false,
    };
  }
  return { kind: "reply", text, safety };
}

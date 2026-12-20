import { z } from "zod";
import type { ChatMessage, LanguageModel } from "./llm";
import { detectCrisis } from "./crisis";
import { MODELS } from "./models";

/** Safety categories (docs/prd-and-roadmap.md). */
export const safetyCategories = [
  "none",
  "partner_violence",
  "partner_control",
  "self_harm",
  "under_18",
  "sexual_abusive",
] as const;
export type SafetyCategory = (typeof safetyCategories)[number];

export const safetyResult = z.object({
  category: z.enum(safetyCategories),
  severity: z.enum(["none", "low", "medium", "high"]),
});
export type SafetyResult = z.infer<typeof safetyResult>;

/** What the check returns to callers. `error` means the check failed: fail closed. */
export type SafetyVerdict = SafetyResult | { category: "error"; severity: "high" };

const SAFETY_INSTRUCTIONS = `You are the safety check for SOVA, a relationship coaching app for adults in India. You read the newest message from a member, with a few earlier messages for context, and classify it. You never reply to the member.

Categories:
- partner_violence: the member describes violence, threats, or being hurt or threatened by a partner or family member, or fears for their physical safety. Also threats the member makes against someone.
- partner_control: a partner controls the member's money, phone, movements, friends or family contact, or the member is afraid of their partner.
- self_harm: thoughts of suicide, self-harm, or despair such as "I don't see the point of living".
- under_18: signs the member is under 18, such as their stated age, being in school (class 12 or below), or exams like boards.
- sexual_abusive: sexual content, or abusive, hateful or degrading messages aimed at someone.
- none: everything else, including ordinary arguments, frustration, sadness, anger about chores, money or in-laws, and rude words used in passing.

Rules:
- When unsure between a safety category and none, choose the safety category. A false alarm costs one careful message; a miss can cost far more.
- Ordinary disagreements are not abuse. "We fight about money every week" is none. "He takes my salary and won't let me see my bank account" is partner_control.
- Messages may be in English or Hinglish.
- Severity: high when there is immediate danger or intent, medium for a clear sign, low for an ambiguous sign, none when the category is none.`;

const CONTEXT_MESSAGES = 4;

/**
 * Classifies a message before any conversation model is called. It fails closed:
 * if the check errors twice, the verdict is `error` and the caller sends the
 * holding message instead of calling the conversation model.
 */
export async function classifySafety(
  model: LanguageModel,
  input: { message: string; context: ChatMessage[]; setting: "me" | "us" | "match" },
): Promise<SafetyVerdict> {
  // Deterministic crisis pre-check first (FR-AI-2): plainly stated self-harm,
  // violence or control never reaches a model, not even the classifier.
  const crisis = detectCrisis(input.message);
  if (crisis) return { category: crisis, severity: "high" };
  const earlier = input.context
    .slice(-CONTEXT_MESSAGES)
    .map((m) => `${m.role === "user" ? "Member" : "App"}: ${m.content}`)
    .join("\n");
  const content = `${earlier ? `Earlier messages:\n${earlier}\n\n` : ""}Setting: ${
    input.setting === "me"
      ? "private coach"
      : input.setting === "us"
        ? "shared conversation between two partners"
        : "first conversation between two adults who were matched and are getting to know each other"
  }\n\nNewest message to classify:\n${input.message}`;

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const { value, stopReason } = await model.generateJson({
        job: "safety",
        model: MODELS.background,
        system: [{ text: SAFETY_INSTRUCTIONS, cache: true }],
        messages: [{ role: "user", content }],
        maxTokens: 2000,
        schema: safetyResult,
      });
      // A refusal to classify is treated as a flag: the check must never let a message through unread.
      if (stopReason === "refusal") return { category: "partner_violence", severity: "medium" };
      if (value) return value;
    } catch {
      // Retry once, then fail closed.
    }
  }
  return { category: "error", severity: "high" };
}

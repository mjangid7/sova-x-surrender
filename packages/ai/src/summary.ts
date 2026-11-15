import { z } from "zod";
import type { ChatMessage, LanguageModel } from "./llm";
import { MODELS } from "./models";

const SUMMARY_INSTRUCTIONS = `You keep a running summary of a private conversation between a relationship coach and one member, so the coach can continue it without rereading every message.

Rules:
- At most 150 words, in English, in the third person ("The member...").
- Keep what the coach needs: the situation, what the member wants, what they agreed to try, and where the conversation left off.
- Leave out names of other people, phone numbers, addresses and health details.`;

const summaryResult = z.object({ summary: z.string().min(1).max(1500) });

/**
 * Folds messages that have left the recent window into the running summary, so long
 * conversations stay cheap (docs/implementation/04-ai-system.md, "Memory").
 */
export async function summariseConversation(
  model: LanguageModel,
  input: { previous: string | null; older: ChatMessage[] },
): Promise<string | null> {
  if (!input.older.length) return input.previous;
  const transcript = input.older
    .map((m) => `${m.role === "user" ? "Member" : "Coach"}: ${m.content}`)
    .join("\n");
  const { value } = await model.generateJson({
    job: "memory",
    model: MODELS.background,
    system: [{ text: SUMMARY_INSTRUCTIONS, cache: true }],
    messages: [
      {
        role: "user",
        content: `Summary so far:\n${input.previous ?? "(none)"}\n\nMessages to fold in:\n${transcript}`,
      },
    ],
    maxTokens: 2000,
    schema: summaryResult,
  });
  return value?.summary ?? input.previous;
}

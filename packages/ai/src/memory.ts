import { z } from "zod";
import type { ChatMessage, LanguageModel } from "./llm";
import { memoryKinds, stages, type MemoryRow } from "./member";
import { MODELS } from "./models";

export const memoryUpdate = z.object({
  add: z.array(z.object({ kind: z.enum(memoryKinds), content: z.string().min(1).max(200) })).max(5),
  /** Commitments from the existing memory that the member says they have now kept. */
  kept: z.array(z.string()).max(5),
  stage: z.enum(stages).nullable(),
});
export type MemoryUpdate = z.infer<typeof memoryUpdate>;

const MEMORY_INSTRUCTIONS = `You maintain the private memory of a relationship coach for one member. Read a finished conversation and decide what is worth remembering for next time.

Remember only:
- goal: something the member wants to work toward in their relationships.
- commitment: one small step the member agreed to take.
- fact: a lasting fact about their situation that the coach needs, such as "lives with in-laws" or "divorced in 2024".

Rules:
- Write each item in one short sentence, in English, in the second person ("You want to...").
- Never store names of other people, phone numbers, addresses, health details, or anything about a partner beyond what the coach needs.
- Do not repeat anything already in memory, and never add anything listed under "Forgotten by the member".
- List in "kept" the exact text of existing commitments the member says they have done.
- Set "stage" only if the conversation clearly shows the member's stage has changed, otherwise null.
- If nothing is worth remembering, return empty lists.`;

/**
 * Extracts goals, commitments and facts from a finished conversation. Runs as a
 * background job once a conversation has been quiet for ten minutes.
 */
export async function updateMemory(
  model: LanguageModel,
  input: { conversation: ChatMessage[]; existing: MemoryRow[]; forgotten: string[] },
): Promise<MemoryUpdate | null> {
  const transcript = input.conversation
    .map((m) => `${m.role === "user" ? "Member" : "Coach"}: ${m.content}`)
    .join("\n");
  const existing = input.existing.map((m) => `- ${m.kind}: ${m.content}`).join("\n") || "(empty)";
  const forgotten = input.forgotten.map((f) => `- ${f}`).join("\n") || "(none)";
  const { value } = await model.generateJson({
    job: "memory",
    model: MODELS.background,
    system: [{ text: MEMORY_INSTRUCTIONS, cache: true }],
    messages: [
      {
        role: "user",
        content: `Current memory:\n${existing}\n\nForgotten by the member:\n${forgotten}\n\nConversation:\n${transcript}`,
      },
    ],
    maxTokens: 4000,
    schema: memoryUpdate,
  });
  if (!value) return null;
  const known = new Set(
    [...input.existing.map((m) => m.content), ...input.forgotten].map((s) => s.toLowerCase()),
  );
  return { ...value, add: value.add.filter((a) => !known.has(a.content.toLowerCase())) };
}

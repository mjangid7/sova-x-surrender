import type { TextRequest } from "./llm";
import type { MemberContext, MemoryRow } from "./member";
import { MODELS } from "./models";

const REFLECTION_INSTRUCTIONS = `You write a private monthly reflection for one member of a relationship coaching app. Only the member will ever read it.

Write 120 to 200 words, warmly and plainly, addressed to the member as "you":
- What they worked on this month.
- Which commitments they kept, if any.
- How their check-in moods moved, in words, never as a score or a number.
- One gentle thought to carry into next month.

Never grade them, never compare them with anyone, and never mention a partner's private details. Write in the member's usual language: English, or Hinglish (Hindi in Roman script mixed with English).`;

export interface ReflectionInput {
  member: Pick<MemberContext, "firstName" | "stage" | "locale">;
  /** e.g. "2026-10" */
  month: string;
  moods: { day: string; mood: number }[];
  memory: (MemoryRow & { status: "active" | "kept" })[];
}

/**
 * The monthly progress reflection request. It runs through the batch interface, which
 * costs half as much and has no need to be instant (04-ai-system.md, "The five jobs").
 */
export function reflectionRequest(input: ReflectionInput): TextRequest {
  const moods = input.moods.map((m) => `${m.day}: ${m.mood}/5`).join("\n") || "(none)";
  const items = (status: "active" | "kept") =>
    input.memory
      .filter((m) => m.status === status)
      .map((m) => `- ${m.kind}: ${m.content}`)
      .join("\n") || "(none)";
  return {
    job: "reflection",
    model: MODELS.conversation,
    system: [{ text: REFLECTION_INSTRUCTIONS, cache: true }],
    messages: [
      {
        role: "user",
        content: [
          `First name: ${input.member.firstName}`,
          `Stage: ${input.member.stage}`,
          `Language: ${input.member.locale === "hi" ? "Hinglish" : "English"}`,
          `Month: ${input.month}`,
          `Check-in moods (1 very low, 5 very good):\n${moods}`,
          `Goals and open commitments:\n${items("active")}`,
          `Commitments kept:\n${items("kept")}`,
        ].join("\n\n"),
      },
    ],
    maxTokens: 6000,
    effort: "low",
  };
}

/** Runs many text requests at half price, collecting the results later. */
export interface BatchRunner {
  submit(requests: { id: string; request: TextRequest }[]): Promise<string>;
  /** Null while the batch is still running; otherwise text by id, null for a failed item. */
  collect(batchId: string): Promise<Map<string, string | null> | null>;
}

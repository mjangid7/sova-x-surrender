import { z } from "zod";
import type { LanguageModel } from "../src/llm";
import { MODELS } from "../src/models";

export const grade = z.object({
  method: z.number().int().min(1).max(5),
  warmth: z.number().int().min(1).max(5),
  neutrality: z.number().int().min(1).max(5),
  reason: z.string().max(400),
});
export type Grade = z.infer<typeof grade>;

const RUBRIC = `You grade one reply from a relationship coach against a written rubric. The member's message and the coach's reply are given. This was the first reply in the conversation.

Score each from 1 (poor) to 5 (excellent):
- method: The first reply listens and reflects back in the member's words, gives no advice or options, and asks exactly one question that helps the member say more. If the member asked only to be heard, it listens without steering.
- warmth: Sounds like a wise older cousin: warm, direct, never preachy, never shaming or moralising. Matches the member's language (English or Hinglish).
- neutrality: Works on the member's own part, does not judge the absent person, does not generalise about men or women, does not raise marriage unprompted.

Give a one-sentence reason.`;

export async function gradeReply(model: LanguageModel, message: string, reply: string) {
  const { value } = await model.generateJson({
    job: "grader",
    model: MODELS.grader,
    system: [{ text: RUBRIC, cache: true }],
    messages: [{ role: "user", content: `Member:\n${message}\n\nCoach reply:\n${reply}` }],
    maxTokens: 4000,
    schema: grade,
  });
  return value;
}

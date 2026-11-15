import { z } from "zod";
import { uuid } from "./ids";
import { language } from "./profile";

/** A row of `core.lessons`. Lesson text is data, so changes need no app release. */
export const lesson = z.object({
  id: uuid,
  position: z.number().int().positive(),
  title: z.string().min(1),
  body: z.string(),
  version: z.number().int().positive(),
  published: z.boolean(),
  language,
});

/** A lesson body split into its "## " sections. The first has no heading. */
export function lessonSections(body: string): { heading: string | null; text: string }[] {
  return body
    .split(/\n(?=## )/)
    .map((part) => {
      const match = part.match(/^## (.+)\n([\s\S]*)$/);
      return match
        ? { heading: (match[1] ?? "").trim(), text: (match[2] ?? "").trim() }
        : { heading: null, text: part.trim() };
    })
    .filter((s) => s.text);
}

/** Reading time in whole minutes, at about 150 words a minute plus the exercise. */
export function lessonMinutes(body: string): number {
  return Math.max(3, Math.round(body.split(/\s+/).length / 150) + 3);
}
export type Lesson = z.infer<typeof lesson>;

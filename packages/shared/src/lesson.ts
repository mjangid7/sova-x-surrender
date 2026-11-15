import { z } from "zod";
import { uuid } from "./ids";

/** A row of `core.lessons`. Lesson text is data, so changes need no app release. */
export const lesson = z.object({
  id: uuid,
  position: z.number().int().positive(),
  title: z.string().min(1),
  body: z.string(),
  version: z.number().int().positive(),
  published: z.boolean(),
});
export type Lesson = z.infer<typeof lesson>;

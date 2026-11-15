import { z } from "zod";
import { asMember } from "../db";
import { errors, json } from "../http";
import type { MeDeps } from "./deps";

export const lessonProgressInput = z
  .object({
    /** The member's answer to the module's exercise. */
    answer: z.string().max(4000).nullish(),
    /** What the member takes away from it. */
    reflection: z.string().max(4000).nullish(),
    completed: z.boolean().optional(),
  })
  .refine((v) => v.answer !== undefined || v.reflection !== undefined || v.completed !== undefined);

/**
 * PUT /me/lessons/:id/progress. Both free-text fields are encrypted, like every other
 * private text a member writes. Lesson content itself is read by the app directly.
 */
export async function putLessonProgress(
  deps: MeDeps,
  memberId: string,
  lessonId: string,
  body: unknown,
): Promise<Response> {
  const parsed = lessonProgressInput.safeParse(body);
  if (!parsed.success) return errors.invalid();
  const { answer, reflection, completed } = parsed.data;
  const enc = async (v: string | null | undefined) => (v ? deps.envelope.encrypt(v) : null);

  const saved = await asMember(deps.sql, memberId, async (tx) => {
    const [lesson] = await tx`select id from core.lessons where id = ${lessonId} and published`;
    if (!lesson) return false;
    const [current] = await tx<
      { answer: string | null; reflection: string | null; completed_at: Date | null }[]
    >`
      select answer, reflection, completed_at from private.lesson_progress where lesson_id = ${lessonId}`;
    const next = {
      answer: answer === undefined ? (current?.answer ?? null) : await enc(answer),
      reflection: reflection === undefined ? (current?.reflection ?? null) : await enc(reflection),
      completed_at:
        completed === undefined
          ? (current?.completed_at ?? null)
          : completed
            ? (current?.completed_at ?? new Date())
            : null,
    };
    await tx`
      insert into private.lesson_progress (member_id, lesson_id, answer, reflection, completed_at)
      values (${memberId}, ${lessonId}, ${next.answer}, ${next.reflection}, ${next.completed_at})
      on conflict (member_id, lesson_id) do update
        set answer = excluded.answer, reflection = excluded.reflection, completed_at = excluded.completed_at`;
    return true;
  });
  return saved ? json({ saved: true }) : errors.notFound();
}

/** GET /me/lessons/progress: the member's progress on every module, decrypted. */
export async function listLessonProgress(deps: MeDeps, memberId: string): Promise<Response> {
  const progress = await asMember(deps.sql, memberId, async (tx) => {
    const rows = await tx<
      {
        lesson_id: string;
        answer: string | null;
        reflection: string | null;
        completed_at: Date | null;
      }[]
    >`
      select lesson_id, answer, reflection, completed_at from private.lesson_progress`;
    return Promise.all(
      rows.map(async (r) => ({
        lessonId: r.lesson_id,
        answer: r.answer ? await deps.envelope.decrypt(r.answer) : null,
        reflection: r.reflection ? await deps.envelope.decrypt(r.reflection) : null,
        completedAt: r.completed_at,
      })),
    );
  });
  return json({ progress });
}

/** GET /me/reflections: the member's monthly reflections, newest first. */
export async function listReflections(deps: MeDeps, memberId: string): Promise<Response> {
  const reflections = await asMember(deps.sql, memberId, async (tx) => {
    const rows = await tx<{ period: string; body: string }[]>`
      select to_char(period, 'YYYY-MM-DD') as period, body from private.reflections order by period desc`;
    return Promise.all(
      rows.map(async (r) => ({ period: r.period, text: await deps.envelope.decrypt(r.body) })),
    );
  });
  return json({ reflections });
}

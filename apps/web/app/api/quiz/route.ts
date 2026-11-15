import { cookies } from "next/headers";
import { z } from "zod";
import { quizAnswers, summariseQuiz } from "@surrender/shared";
import { randomCode } from "@/lib/codes";
import { RESULT_COOKIE, YEAR, cookieOptions } from "@/lib/cookies";
import { store } from "@/lib/store";
import { visitor } from "@/lib/visitor";

const body = z.object({
  answers: quizAnswers,
  display_name: z.string().trim().min(1).max(40).nullable(),
});

/** Saves a finished quiz and returns the share code for its result page. */
export async function POST(request: Request) {
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "invalid" }, { status: 400 });
  const v = await visitor();
  const summary = summariseQuiz(parsed.data.answers);
  const shareCode = randomCode();
  const s = store();
  await s.saveQuizResult({
    share_code: shareCode,
    visitor_id: v.id,
    headline_variant: v.variant,
    answers: parsed.data.answers,
    summary,
    display_name: parsed.data.display_name,
  });
  await s.recordEvent("quiz_complete", v.id, v.variant);
  const jar = await cookies();
  const owned = (jar.get(RESULT_COOKIE)?.value ?? "").split(",").filter(Boolean).slice(-4);
  jar.set(RESULT_COOKIE, [...owned, shareCode].join(","), { ...cookieOptions, maxAge: YEAR });
  return Response.json({ share_code: shareCode });
}

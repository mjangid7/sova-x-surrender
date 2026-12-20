import { budgetedModel } from "../ai-budget";
import { BudgetExceeded, checkinReply, coachModelFor, fixedResponse, type Mood } from "@sova/ai";
import { z } from "zod";
import { asMember } from "../db";
import { localDay, streak } from "../days";
import { errors, json } from "../http";
import { hasCouplePlan, recordSafety } from "./coach";
import { loadMemberContext, loadProfile } from "./context";
import type { MeDeps } from "./deps";

export const checkinInput = z.object({
  /** How are you today? 1 very low to 5 very good. */
  mood: z.number().int().min(1).max(5),
  /** What is on your mind? Optional. */
  note: z.string().trim().max(500).nullish(),
});

/**
 * POST /me/checkins: today's check-in and the coach's two or three sentence reply
 * (docs/prd-and-roadmap.md, "The daily check-in"). One per member per day, in the
 * member's own time zone.
 */
export async function postCheckin(
  deps: MeDeps,
  memberId: string,
  body: unknown,
): Promise<Response> {
  const parsed = checkinInput.safeParse(body);
  if (!parsed.success) return errors.invalid(parsed.error.issues.map((i) => i.path.join(".")));
  const mood = parsed.data.mood as Mood;
  const note = parsed.data.note || null;
  const now = (deps.now ?? (() => new Date()))();

  const prepared = await asMember(deps.sql, memberId, async (tx) => {
    const profile = await loadProfile(tx, memberId);
    if (!profile) return { ok: false, error: errors.conflict("no_profile") } as const;
    const today = localDay(now, profile.timezone);
    const [existing] = await tx`select 1 from private.checkins where day = ${today}`;
    if (existing) return { ok: false, error: errors.conflict("already_checked_in") } as const;
    return {
      ok: true,
      profile,
      today,
      plan: await hasCouplePlan(tx, memberId),
      member: await loadMemberContext(tx, deps.envelope, profile),
    } as const;
  });
  if (!prepared.ok) return prepared.error;
  const { profile, today, plan, member } = prepared;
  if (profile.under_review) return errors.conflict("under_review");

  let outcome;
  try {
    outcome = await checkinReply(budgetedModel(deps.model, deps.sql, memberId, deps.aiBudget), {
      member,
      mood,
      note,
      model: coachModelFor(plan),
    });
  } catch (error) {
    if (error instanceof BudgetExceeded) {
      outcome = {
        kind: "fixed" as const,
        text: fixedResponse("daily_limit", profile.language),
        safety: { category: "none" as const, severity: "none" as const },
        reason: "daily_limit",
        stopCoaching: false,
      };
    } else {
      deps.log(
        "checkin_failed",
        {
          member: memberId,
          error: error instanceof Error ? error.name : "unknown",
        },
        error,
      );
      return json({ error: "try_again" }, 503);
    }
  }
  // The safety check could not run, so nothing was judged: keep the day open for a retry
  // rather than spend the member's one check-in on the holding reply.
  if (outcome.kind === "fixed" && outcome.reason === "safety_error") {
    deps.log("checkin_failed", { member: memberId, error: "safety_error" });
    return json({ error: "try_again" }, 503);
  }

  const days = await asMember(deps.sql, memberId, async (tx) => {
    const encryptedNote = note ? await deps.envelope.encrypt(note) : null;
    const encryptedReply = await deps.envelope.encrypt(outcome.text);
    await tx`
      insert into private.checkins (member_id, day, mood, body, coach_reply)
      values (${memberId}, ${today}, ${mood}, ${encryptedNote}, ${encryptedReply})
      on conflict (member_id, day) do nothing`;
    await recordSafety(tx, memberId, outcome);
    return tx<{ day: string }[]>`
      select to_char(day, 'YYYY-MM-DD') as day from private.checkins order by day desc limit 400`;
  });

  deps.log("checkin", {
    member: memberId,
    outcome: outcome.kind === "reply" ? "reply" : outcome.reason,
  });
  return json({
    day: today,
    mood,
    reply: outcome.text,
    kind: outcome.kind === "reply" ? "reply" : outcome.reason,
    streak: streak(
      days.map((d) => d.day),
      today,
    ),
  });
}

/** GET /me/checkins?days=30: recent check-ins, decrypted, with the current streak. */
export async function listCheckins(deps: MeDeps, memberId: string, url: URL): Promise<Response> {
  const limit = Math.min(Math.max(Number(url.searchParams.get("days")) || 30, 1), 400);
  const now = (deps.now ?? (() => new Date()))();
  const result = await asMember(deps.sql, memberId, async (tx) => {
    const profile = await loadProfile(tx, memberId);
    const today = localDay(now, profile?.timezone ?? "Asia/Kolkata");
    const rows = await tx<
      { day: string; mood: number; body: string | null; coach_reply: string | null }[]
    >`
      select to_char(day, 'YYYY-MM-DD') as day, mood, body, coach_reply
        from private.checkins order by day desc limit 400`;
    const checkins = await Promise.all(
      rows.slice(0, limit).map(async (r) => ({
        day: r.day,
        mood: r.mood,
        note: r.body ? await deps.envelope.decrypt(r.body) : null,
        reply: r.coach_reply ? await deps.envelope.decrypt(r.coach_reply) : null,
      })),
    );
    return {
      today,
      checkins,
      streak: streak(
        rows.map((r) => r.day),
        today,
      ),
      doneToday: rows[0]?.day === today,
    };
  });
  return json(result);
}

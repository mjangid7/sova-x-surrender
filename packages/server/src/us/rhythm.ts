import { z } from "zod";
import { asMember, type TransactionSql } from "../db";
import { errors, json } from "../http";
import { agreementInput } from "./agreements";
import type { UsDeps } from "./deps";
import { applyFlag, checkShared } from "./safety";
import { hasPlan, isRestricted, loadSpace, notifyPartner, sideOf, type Space } from "./space";

// Appreciation notes --------------------------------------------------------------------

const appreciationInput = z.object({ body: z.string().trim().min(1).max(280) });

export async function listAppreciations(tx: TransactionSql, spaceId: string, memberId: string) {
  const rows = await tx<{ from_member: string; body: string; day: string; created_at: Date }[]>`
    select from_member, body, to_char(day, 'YYYY-MM-DD') as day, created_at
      from shared.appreciations where space_id = ${spaceId}
     order by created_at desc limit 60`;
  return rows.map((r) => ({
    from: r.from_member === memberId ? "me" : "partner",
    body: r.body,
    day: r.day,
    createdAt: r.created_at,
  }));
}

/**
 * POST /us/appreciations: one short thank-you a day. The partner is notified in generic
 * words, and the note appears in the shared space.
 */
export async function sendAppreciation(deps: UsDeps, memberId: string, body: unknown) {
  const parsed = appreciationInput.safeParse(body);
  if (!parsed.success) return errors.invalid(parsed.error.issues.map((i) => i.path.join(".")));
  const pre = await asMember(deps.sql, memberId, async (tx) => {
    const space = await loadSpace(tx, memberId);
    if (!space || space.members.length < 2) return { error: errors.conflict("no_partner") };
    if (await isRestricted(tx, memberId)) return { error: json({ error: "restricted" }, 403) };
    const [sent] = await tx`
      select 1 from shared.appreciations
       where space_id = ${space.id} and from_member = ${memberId}
         and day = (now() at time zone 'Asia/Kolkata')::date`;
    if (sent) return { error: errors.conflict("already_sent_today") };
    return { space };
  });
  if ("error" in pre && pre.error) return pre.error;
  const space = pre.space as Space;
  const verdict = await checkShared(deps, memberId, parsed.data.body);
  const result = await asMember(deps.sql, memberId, async (tx) => {
    const flag = await applyFlag(tx, deps.envelope, verdict, { memberId, space });
    if (flag) return { flag };
    await tx`insert into shared.appreciations (space_id, from_member, body, day)
             values (${space.id}, ${memberId}, ${parsed.data.body}, (now() at time zone 'Asia/Kolkata')::date)
             on conflict do nothing`;
    return { flag: null };
  });
  if (result.flag) return json({ sent: false, flag: result.flag }, 422);
  await notifyPartner(deps, memberId, space.id, "appreciation");
  return json({ sent: true }, 201);
}

// Weekly check-in -----------------------------------------------------------------------

/** The three prompts of the fifteen-minute weekly check-in. */
export const WEEKLY_PROMPTS = ["wentWell", "adjust", "tryNext"] as const;

const answersInput = z.object({
  wentWell: z.string().trim().min(1).max(1000),
  adjust: z.string().trim().min(1).max(1000),
  tryNext: z.string().trim().min(1).max(1000),
});
const scheduleInput = z.object({ at: z.iso.datetime({ offset: true }) });
const completeInput = z.object({ agreement: agreementInput.optional() });

type Answers = Record<(typeof WEEKLY_PROMPTS)[number], string>;
interface WeeklyRow {
  week: string;
  scheduled_for: Date | null;
  answers: { a?: Answers; b?: Answers };
  agreement_id: string | null;
  completed_at: Date | null;
}

const WEEK = `date_trunc('week', now() at time zone 'Asia/Kolkata')::date`;

async function thisWeek(tx: TransactionSql, spaceId: string): Promise<WeeklyRow> {
  await tx`insert into shared.weekly_checkins (space_id, week)
           values (${spaceId}, ${tx.unsafe(WEEK)}) on conflict do nothing`;
  const [row] = await tx<WeeklyRow[]>`
    select to_char(week, 'YYYY-MM-DD') as week, scheduled_for, answers, agreement_id, completed_at
      from shared.weekly_checkins where space_id = ${spaceId} and week = ${tx.unsafe(WEEK)} for update`;
  return row as WeeklyRow;
}

type Pre =
  { ok: false; response: Response } | { ok: true; space: Space; side: "a" | "b"; row: WeeklyRow };

/** The weekly check-in is part of the couple plan. */
async function weekly<T>(
  deps: UsDeps,
  memberId: string,
  fn: (tx: TransactionSql, pre: Extract<Pre, { ok: true }>) => Promise<T>,
): Promise<T | Response> {
  return asMember(deps.sql, memberId, async (tx) => {
    const space = await loadSpace(tx, memberId);
    if (!space || space.members.length < 2) return errors.conflict("no_partner");
    if (!(await hasPlan(tx, space.id)))
      return json(
        { error: "plan_required", limit: "weekly", limitValue: 0, used: 0, remaining: 0 },
        402,
      );
    return fn(tx, {
      ok: true,
      space,
      side: sideOf(space, memberId),
      row: await thisWeek(tx, space.id),
    });
  });
}

async function decryptAnswers(deps: UsDeps, answers: Answers | undefined) {
  if (!answers) return null;
  const out = {} as Answers;
  for (const key of WEEKLY_PROMPTS) out[key] = await deps.envelope.decrypt(answers[key]);
  return out;
}

/**
 * GET /us/weekly: this week's check-in. Each partner's answers stay hidden from the other
 * until both have answered, so neither is led by the other's.
 */
export async function getWeekly(deps: UsDeps, memberId: string) {
  const result = await weekly(deps, memberId, async (_tx, { side, row }) => {
    const other = side === "a" ? "b" : "a";
    const both = !!row.answers.a && !!row.answers.b;
    return json({
      week: row.week,
      scheduledFor: row.scheduled_for,
      completedAt: row.completed_at,
      agreementId: row.agreement_id,
      prompts: WEEKLY_PROMPTS,
      mine: await decryptAnswers(deps, row.answers[side]),
      partnerAnswered: !!row.answers[other],
      partner: both ? await decryptAnswers(deps, row.answers[other]) : null,
    });
  });
  return result;
}

/** PUT /us/weekly/schedule: when the couple will sit down together. A reminder follows. */
export async function scheduleWeekly(deps: UsDeps, memberId: string, body: unknown) {
  const parsed = scheduleInput.safeParse(body);
  if (!parsed.success) return errors.invalid(parsed.error.issues.map((i) => i.path.join(".")));
  return weekly(deps, memberId, async (tx, { space }) => {
    await tx`update shared.weekly_checkins set scheduled_for = ${new Date(parsed.data.at)}
              where space_id = ${space.id} and week = ${tx.unsafe(WEEK)}`;
    return json({ scheduledFor: parsed.data.at });
  });
}

/** PUT /us/weekly/answers: this partner's answers to the three prompts, encrypted. */
export async function answerWeekly(deps: UsDeps, memberId: string, body: unknown) {
  const parsed = answersInput.safeParse(body);
  if (!parsed.success) return errors.invalid(parsed.error.issues.map((i) => i.path.join(".")));
  const verdict = await checkShared(
    deps,
    memberId,
    WEEKLY_PROMPTS.map((k) => parsed.data[k]).join("\n\n"),
  );
  const result = await weekly(deps, memberId, async (tx, { space, side, row }) => {
    if (row.completed_at) return errors.conflict("completed");
    const flag = await applyFlag(tx, deps.envelope, verdict, { memberId, space });
    if (flag) return json({ saved: false, flag }, 422);
    const encrypted = {} as Answers;
    for (const key of WEEKLY_PROMPTS)
      encrypted[key] = await deps.envelope.encrypt(parsed.data[key]);
    await tx`update shared.weekly_checkins
                set answers = answers || ${tx.json({ [side]: encrypted })}
              where space_id = ${space.id} and week = ${tx.unsafe(WEEK)}`;
    return json({ saved: true, partnerAnswered: !!row.answers[side === "a" ? "b" : "a"] });
  });
  if (result instanceof Response && result.status === 200) {
    const spaceId = await asMember(
      deps.sql,
      memberId,
      async (tx) => (await loadSpace(tx, memberId))?.id,
    );
    if (spaceId) await notifyPartner(deps, memberId, spaceId, "turn", "/us/weekly");
  }
  return result;
}

/**
 * POST /us/weekly/complete: closes this week's check-in, with at most one new agreement
 * as a draft for both to accept.
 */
export async function completeWeekly(deps: UsDeps, memberId: string, body: unknown) {
  const parsed = completeInput.safeParse(body ?? {});
  if (!parsed.success) return errors.invalid(parsed.error.issues.map((i) => i.path.join(".")));
  const proposal = parsed.data.agreement;
  return weekly(deps, memberId, async (tx, { space, side, row }) => {
    if (row.completed_at) return errors.conflict("completed");
    if (!row.answers.a || !row.answers.b) return errors.conflict("waiting_for_partner");
    let agreementId: string | null = null;
    if (proposal) {
      const [created] = await tx<{ id: string }[]>`
        insert into shared.agreements (space_id, title, body, review_on, accepted_a_at, accepted_b_at)
        values (${space.id}, ${proposal.title}, ${proposal.body},
                (now() at time zone 'Asia/Kolkata')::date + ${proposal.reviewInDays}::int,
                ${side === "a" ? new Date() : null}, ${side === "b" ? new Date() : null})
        returning id`;
      agreementId = created?.id ?? null;
    }
    await tx`update shared.weekly_checkins set completed_at = now(), agreement_id = ${agreementId}
              where space_id = ${space.id} and week = ${tx.unsafe(WEEK)}`;
    return json({ completed: true, agreementId });
  });
}

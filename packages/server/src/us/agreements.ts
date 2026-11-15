import { z } from "zod";
import { asMember, type TransactionSql } from "../db";
import { errors, json } from "../http";
import type { UsDeps } from "./deps";
import { FREE_ACTIVE_AGREEMENTS, hasPlan, loadSpace, notifyPartner, sideOf, usage } from "./space";

interface AgreementRow {
  id: string;
  space_id: string;
  topic_id: string | null;
  title: string;
  body: string;
  status: "draft" | "active" | "needs_change" | "ended";
  review_on: string | null;
  accepted_a_at: Date | null;
  accepted_b_at: Date | null;
  created_at: Date;
}

export const agreementInput = z.object({
  title: z.string().trim().min(1).max(120),
  body: z.string().trim().min(1).max(2000),
  reviewInDays: z.number().int().min(7).max(90).default(21),
});

const reviewInput = z.object({ outcome: z.enum(["working", "needs_change"]) });

function view(a: AgreementRow, side: "a" | "b") {
  const mine = side === "a" ? a.accepted_a_at : a.accepted_b_at;
  const theirs = side === "a" ? a.accepted_b_at : a.accepted_a_at;
  return {
    id: a.id,
    topicId: a.topic_id,
    title: a.title,
    body: a.body,
    status: a.status,
    reviewOn: a.review_on,
    acceptedByMe: !!mine,
    acceptedByPartner: !!theirs,
    createdAt: a.created_at,
  };
}

export async function listAgreements(tx: TransactionSql, spaceId: string, side: "a" | "b") {
  const rows = await tx<AgreementRow[]>`
    select id, space_id, topic_id, title, body, status, to_char(review_on, 'YYYY-MM-DD') as review_on,
           accepted_a_at, accepted_b_at, created_at
      from shared.agreements where space_id = ${spaceId}
     order by (status = 'ended'), created_at desc limit 100`;
  return rows.map((r) => view(r, side));
}

async function loadAgreement(tx: TransactionSql, id: string) {
  const [row] = await tx<AgreementRow[]>`
    select id, space_id, topic_id, title, body, status, to_char(review_on, 'YYYY-MM-DD') as review_on,
           accepted_a_at, accepted_b_at, created_at
      from shared.agreements where id = ${id} for update`;
  return row ?? null;
}

type Result = { ok: true; value: unknown; notify?: boolean } | { ok: false; response: Response };

async function withAgreement(
  deps: UsDeps,
  memberId: string,
  id: string,
  fn: (tx: TransactionSql, a: AgreementRow, side: "a" | "b", spaceId: string) => Promise<Result>,
): Promise<Response> {
  const result = await asMember(deps.sql, memberId, async (tx) => {
    const space = await loadSpace(tx, memberId);
    const agreement = await loadAgreement(tx, id);
    if (!space || !agreement || agreement.space_id !== space.id)
      return { ok: false, response: errors.notFound() } as Result;
    return fn(tx, agreement, sideOf(space, memberId), space.id);
  });
  if (!result.ok) return result.response;
  if (result.notify) {
    const spaceId = (result.value as { spaceId?: string }).spaceId;
    if (spaceId) await notifyPartner(deps, memberId, spaceId, "agreement");
  }
  return json(result.value);
}

/**
 * POST /us/agreements: an agreement written by hand, accepted by its writer. It is saved
 * only when both accept (01-product-plan.md, "Agreements").
 */
export async function createAgreement(deps: UsDeps, memberId: string, body: unknown) {
  const parsed = agreementInput.safeParse(body);
  if (!parsed.success) return errors.invalid(parsed.error.issues.map((i) => i.path.join(".")));
  const { title, body: text, reviewInDays } = parsed.data;
  const created = await asMember(deps.sql, memberId, async (tx) => {
    const space = await loadSpace(tx, memberId);
    if (!space || space.members.length < 2) return null;
    const side = sideOf(space, memberId);
    const [row] = await tx<AgreementRow[]>`
      insert into shared.agreements (space_id, title, body, review_on, accepted_a_at, accepted_b_at)
      values (${space.id}, ${title}, ${text},
              (now() at time zone 'Asia/Kolkata')::date + ${reviewInDays}::int,
              ${side === "a" ? new Date() : null}, ${side === "b" ? new Date() : null})
      returning id, space_id, topic_id, title, body, status, to_char(review_on, 'YYYY-MM-DD') as review_on,
                accepted_a_at, accepted_b_at, created_at`;
    return { row: row as AgreementRow, side, spaceId: space.id };
  });
  if (!created) return errors.conflict("no_partner");
  await notifyPartner(deps, memberId, created.spaceId, "agreement");
  return json(view(created.row, created.side), 201);
}

/**
 * POST /us/agreements/:id/accept: when both have accepted it becomes active, with its
 * review date. Free couples keep up to three agreements in force.
 */
export function acceptAgreement(deps: UsDeps, memberId: string, id: string) {
  return withAgreement(deps, memberId, id, async (tx, a, side, spaceId) => {
    if (a.status !== "draft") return { ok: false, response: errors.conflict("not_a_draft") };
    const acceptedA = side === "a" ? new Date() : a.accepted_a_at;
    const acceptedB = side === "b" ? new Date() : a.accepted_b_at;
    const both = !!acceptedA && !!acceptedB;
    if (
      both &&
      !(await hasPlan(tx, spaceId)) &&
      (await usage(tx, spaceId)).agreements >= FREE_ACTIVE_AGREEMENTS
    )
      return {
        ok: false,
        response: json({ error: "plan_required", limit: "agreements" }, 402),
      };
    await tx`update shared.agreements
                set accepted_a_at = ${acceptedA}, accepted_b_at = ${acceptedB},
                    status = ${both ? "active" : "draft"}
              where id = ${id}`;
    if (both && a.topic_id)
      await tx`update shared.topics set status = 'agreed' where id = ${a.topic_id}`;
    return { ok: true, value: { status: both ? "active" : "draft", spaceId }, notify: !both };
  });
}

/**
 * POST /us/agreements/:id/decline: either partner can turn down a draft. A draft from a
 * mediated conversation sends the topic back to choosing a way forward.
 */
export function declineAgreement(deps: UsDeps, memberId: string, id: string) {
  return withAgreement(deps, memberId, id, async (tx, a) => {
    if (a.status !== "draft") return { ok: false, response: errors.conflict("not_a_draft") };
    await tx`update shared.agreements set status = 'ended' where id = ${id}`;
    if (a.topic_id)
      await tx`update shared.topics set step = 4, status = 'open', turn_member = opened_by
                where id = ${a.topic_id} and step = 5`;
    return { ok: true, value: { status: "ended" } };
  });
}

/**
 * PUT /us/agreements/:id: agreements can be changed at any time; a change goes back to
 * both partners as a draft, accepted by the one who changed it.
 */
export async function editAgreement(deps: UsDeps, memberId: string, id: string, body: unknown) {
  const parsed = agreementInput.safeParse(body);
  if (!parsed.success) return errors.invalid(parsed.error.issues.map((i) => i.path.join(".")));
  const { title, body: text, reviewInDays } = parsed.data;
  return withAgreement(deps, memberId, id, async (tx, a, side, spaceId) => {
    if (a.status === "ended") return { ok: false, response: errors.conflict("ended") };
    await tx`update shared.agreements
                set title = ${title}, body = ${text}, status = 'draft',
                    review_on = (now() at time zone 'Asia/Kolkata')::date + ${reviewInDays}::int,
                    accepted_a_at = ${side === "a" ? new Date() : null},
                    accepted_b_at = ${side === "b" ? new Date() : null},
                    reminded_on = null
              where id = ${id}`;
    return { ok: true, value: { status: "draft", spaceId }, notify: true };
  });
}

/**
 * POST /us/agreements/:id/review: how it is going. "Working" sets the next follow-up a
 * month on; "needs change" marks it for the couple to reopen.
 */
export async function reviewAgreement(deps: UsDeps, memberId: string, id: string, body: unknown) {
  const parsed = reviewInput.safeParse(body);
  if (!parsed.success) return errors.invalid(parsed.error.issues.map((i) => i.path.join(".")));
  const { outcome } = parsed.data;
  return withAgreement(deps, memberId, id, async (tx, a) => {
    if (a.status !== "active" && a.status !== "needs_change")
      return { ok: false, response: errors.conflict("not_active") };
    await tx`insert into shared.agreement_reviews (agreement_id, member_id, outcome)
             values (${id}, ${memberId}, ${outcome})`;
    if (outcome === "needs_change")
      await tx`update shared.agreements set status = 'needs_change' where id = ${id}`;
    else
      await tx`update shared.agreements
                  set status = 'active',
                      review_on = case
                        when review_on <= (now() at time zone 'Asia/Kolkata')::date + 3
                          then greatest(review_on, (now() at time zone 'Asia/Kolkata')::date) + 30
                        else review_on end
                where id = ${id}`;
    return { ok: true, value: { outcome } };
  });
}

/** POST /us/agreements/:id/end: either partner can end an agreement. */
export function endAgreement(deps: UsDeps, memberId: string, id: string) {
  return withAgreement(deps, memberId, id, async (tx) => {
    await tx`update shared.agreements set status = 'ended' where id = ${id}`;
    return { ok: true, value: { status: "ended" } };
  });
}

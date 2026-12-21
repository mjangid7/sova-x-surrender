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
  proposed_title: string | null;
  proposed_body: string | null;
  proposed_review_on: string | null;
  proposed_by: string | null;
}

/** This round's reviews of one agreement, by whom. */
interface ReviewState {
  mine: "working" | "needs_change" | null;
  partner: "working" | "needs_change" | null;
}

/**
 * Reviews count for the current round when they were made at most this many days before
 * the review date. The app offers the review from the review date on.
 */
const REVIEW_WINDOW_DAYS = 3;

export const agreementInput = z.object({
  title: z.string().trim().min(1).max(120),
  body: z.string().trim().min(1).max(2000),
  reviewInDays: z.number().int().min(7).max(90).default(21),
});

/** A new agreement can come from a mediated topic stuck at choosing a way forward. */
const createInput = agreementInput.extend({ topicId: z.string().uuid().optional() });

const reviewInput = z.object({ outcome: z.enum(["working", "needs_change"]) });

function view(
  a: AgreementRow,
  side: "a" | "b",
  memberId: string,
  reviews: ReviewState = { mine: null, partner: null },
) {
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
    /** A change one partner proposed to this agreement while it stays in force. */
    proposal:
      a.proposed_title !== null && a.proposed_body !== null
        ? {
            title: a.proposed_title,
            body: a.proposed_body,
            reviewOn: a.proposed_review_on,
            byMe: a.proposed_by === memberId,
          }
        : null,
    /** How each partner said it is going, in the current review round. */
    myReview: reviews.mine,
    partnerReview: reviews.partner,
  };
}

const COLUMNS = `id, space_id, topic_id, title, body, status, to_char(review_on, 'YYYY-MM-DD') as review_on,
  accepted_a_at, accepted_b_at, created_at, proposed_title, proposed_body,
  to_char(proposed_review_on, 'YYYY-MM-DD') as proposed_review_on, proposed_by`;

/** The latest review each member made in each agreement's current round. */
async function roundReviews(
  tx: TransactionSql,
  ids: string[],
  memberId: string,
): Promise<Map<string, ReviewState>> {
  const map = new Map<string, ReviewState>();
  if (!ids.length) return map;
  const rows = await tx<
    { agreement_id: string; mine: boolean; outcome: "working" | "needs_change" }[]
  >`
    select distinct on (r.agreement_id, r.member_id)
           r.agreement_id, r.member_id = ${memberId} as mine, r.outcome
      from shared.agreement_reviews r join shared.agreements a on a.id = r.agreement_id
     where r.agreement_id = any(${ids}::uuid[])
       and a.review_on is not null
       and (r.created_at at time zone 'Asia/Kolkata')::date >= a.review_on - ${REVIEW_WINDOW_DAYS}::int
     order by r.agreement_id, r.member_id, r.created_at desc`;
  for (const r of rows) {
    const state = map.get(r.agreement_id) ?? { mine: null, partner: null };
    if (r.mine) state.mine = r.outcome;
    else state.partner = r.outcome;
    map.set(r.agreement_id, state);
  }
  return map;
}

export async function listAgreements(
  tx: TransactionSql,
  spaceId: string,
  side: "a" | "b",
  memberId: string,
) {
  const rows = await tx.unsafe<AgreementRow[]>(
    `select ${COLUMNS} from shared.agreements where space_id = $1
      order by (status = 'ended'), created_at desc limit 100`,
    [spaceId],
  );
  const reviews = await roundReviews(
    tx,
    rows.map((r) => r.id),
    memberId,
  );
  return rows.map((r) => view(r, side, memberId, reviews.get(r.id)));
}

async function loadAgreement(tx: TransactionSql, id: string) {
  const [row] = await tx.unsafe<AgreementRow[]>(
    `select ${COLUMNS} from shared.agreements where id = $1 for update`,
    [id],
  );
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
    if (spaceId) await notifyPartner(deps, memberId, spaceId, "agreement", `/us/agreement/${id}`);
  }
  return json(result.value);
}

/**
 * POST /us/agreements: an agreement written by hand, accepted by its writer. It is saved
 * only when both accept (01-product-plan.md, "Agreements"). With a topicId, it is the
 * couple's own write-up of a mediated topic at step 4: the topic moves to its draft, as
 * when the mediator writes one, and goes back to step 4 if the draft is turned down.
 */
export async function createAgreement(deps: UsDeps, memberId: string, body: unknown) {
  const parsed = createInput.safeParse(body);
  if (!parsed.success) return errors.invalid(parsed.error.issues.map((i) => i.path.join(".")));
  const { title, body: text, reviewInDays, topicId } = parsed.data;
  const created = await asMember(deps.sql, memberId, async (tx) => {
    const space = await loadSpace(tx, memberId);
    if (!space || space.members.length < 2) return null;
    const side = sideOf(space, memberId);
    let fromTopic: string | null = null;
    if (topicId) {
      const [topic] = await tx<{ id: string }[]>`
        update shared.topics set step = 5, turn_member = null
         where id = ${topicId} and space_id = ${space.id} and status = 'open' and step = 4
         returning id`;
      if (!topic) return "topic_not_ready" as const;
      fromTopic = topic.id;
    }
    const [row] = await tx`
      insert into shared.agreements (space_id, topic_id, title, body, review_on, accepted_a_at, accepted_b_at)
      values (${space.id}, ${fromTopic}, ${title}, ${text},
              (now() at time zone 'Asia/Kolkata')::date + ${reviewInDays}::int,
              ${side === "a" ? new Date() : null}, ${side === "b" ? new Date() : null})
      returning id`;
    const created = await loadAgreement(tx, (row as { id: string }).id);
    return { row: created as AgreementRow, side, spaceId: space.id };
  });
  if (!created) return errors.conflict("no_partner");
  if (created === "topic_not_ready") return errors.conflict("topic_not_open");
  await notifyPartner(
    deps,
    memberId,
    created.spaceId,
    "agreement",
    `/us/agreement/${created.row.id}`,
  );
  return json(view(created.row, created.side, memberId), 201);
}

/**
 * POST /us/agreements/:id/accept: when both have accepted it becomes active, with its
 * review date. Free couples keep up to three agreements in force.
 */
export function acceptAgreement(deps: UsDeps, memberId: string, id: string) {
  return withAgreement(deps, memberId, id, async (tx, a, side, spaceId) => {
    if (a.proposed_title !== null && a.status !== "draft" && a.status !== "ended") {
      // The partner's proposed change: accepting it puts the new words in force.
      if (a.proposed_by === memberId)
        return { ok: false, response: errors.conflict("own_proposal") };
      await tx`update shared.agreements
                  set title = proposed_title, body = proposed_body,
                      review_on = coalesce(proposed_review_on, review_on),
                      status = 'active', reminded_on = null,
                      proposed_title = null, proposed_body = null, proposed_review_on = null,
                      proposed_by = null, proposed_at = null
                where id = ${id}`;
      return { ok: true, value: { status: "active", spaceId }, notify: true };
    }
    if (a.status !== "draft") return { ok: false, response: errors.conflict("not_a_draft") };
    const acceptedA = side === "a" ? new Date() : a.accepted_a_at;
    const acceptedB = side === "b" ? new Date() : a.accepted_b_at;
    const both = !!acceptedA && !!acceptedB;
    const usedAgreements = (await usage(tx, spaceId)).agreements;
    if (both && !(await hasPlan(tx, spaceId)) && usedAgreements >= FREE_ACTIVE_AGREEMENTS)
      return {
        ok: false,
        response: json(
          {
            error: "plan_required",
            limit: "agreements",
            limitValue: FREE_ACTIVE_AGREEMENTS,
            used: usedAgreements,
            remaining: 0,
          },
          402,
        ),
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
 * mediated conversation sends the topic back to choosing a way forward. On an agreement in
 * force, it turns down (or withdraws) the proposed change and the agreement stays as it was.
 */
export function declineAgreement(deps: UsDeps, memberId: string, id: string) {
  return withAgreement(deps, memberId, id, async (tx, a) => {
    if (a.proposed_title !== null && a.status !== "draft" && a.status !== "ended") {
      await tx`update shared.agreements
                  set proposed_title = null, proposed_body = null, proposed_review_on = null,
                      proposed_by = null, proposed_at = null
                where id = ${id}`;
      return { ok: true, value: { status: a.status } };
    }
    if (a.status !== "draft") return { ok: false, response: errors.conflict("not_a_draft") };
    await tx`update shared.agreements set status = 'ended' where id = ${id}`;
    if (a.topic_id)
      await tx`update shared.topics set step = 4, status = 'open', turn_member = opened_by
                where id = ${a.topic_id} and step = 5`;
    return { ok: true, value: { status: "ended" } };
  });
}

/**
 * PUT /us/agreements/:id: agreements can be changed at any time. A draft is rewritten and
 * goes back to both, accepted by the one who changed it. An agreement in force keeps its
 * words, and the change waits beside it until the partner accepts or declines it.
 */
export async function editAgreement(deps: UsDeps, memberId: string, id: string, body: unknown) {
  const parsed = agreementInput.safeParse(body);
  if (!parsed.success) return errors.invalid(parsed.error.issues.map((i) => i.path.join(".")));
  const { title, body: text, reviewInDays } = parsed.data;
  return withAgreement(deps, memberId, id, async (tx, a, side, spaceId) => {
    if (a.status === "ended") return { ok: false, response: errors.conflict("ended") };
    if (a.status !== "draft") {
      await tx`update shared.agreements
                  set proposed_title = ${title}, proposed_body = ${text},
                      proposed_review_on = (now() at time zone 'Asia/Kolkata')::date + ${reviewInDays}::int,
                      proposed_by = ${memberId}, proposed_at = now()
                where id = ${id}`;
      return { ok: true, value: { status: a.status, proposed: true, spaceId }, notify: true };
    }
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
 * POST /us/agreements/:id/review: how it is going. Both partners answer. "Needs change"
 * from either marks it for the couple to reopen and tells the partner; when both say
 * "working", the next follow-up is set a month on.
 */
export async function reviewAgreement(deps: UsDeps, memberId: string, id: string, body: unknown) {
  const parsed = reviewInput.safeParse(body);
  if (!parsed.success) return errors.invalid(parsed.error.issues.map((i) => i.path.join(".")));
  const { outcome } = parsed.data;
  return withAgreement(deps, memberId, id, async (tx, a, _side, spaceId) => {
    if (a.status !== "active" && a.status !== "needs_change")
      return { ok: false, response: errors.conflict("not_active") };
    await tx`insert into shared.agreement_reviews (agreement_id, member_id, outcome)
             values (${id}, ${memberId}, ${outcome})`;
    if (outcome === "needs_change") {
      await tx`update shared.agreements set status = 'needs_change' where id = ${id}`;
      return { ok: true, value: { outcome, complete: false, spaceId }, notify: true };
    }
    const reviews = (await roundReviews(tx, [id], memberId)).get(id);
    const inWindow =
      a.review_on !== null &&
      (
        await tx<{ ok: boolean }[]>`
          select ${a.review_on}::date <= (now() at time zone 'Asia/Kolkata')::date + ${REVIEW_WINDOW_DAYS}::int as ok`
      )[0]?.ok;
    const complete =
      reviews?.partner !== "needs_change" && (!inWindow || reviews?.partner === "working");
    if (complete)
      await tx`update shared.agreements
                  set status = 'active', reminded_on = null,
                      review_on = case
                        when review_on <= (now() at time zone 'Asia/Kolkata')::date + ${REVIEW_WINDOW_DAYS}::int
                          then greatest(review_on, (now() at time zone 'Asia/Kolkata')::date) + 30
                        else review_on end
                where id = ${id}`;
    return { ok: true, value: { outcome, complete } };
  });
}

/** POST /us/agreements/:id/end: either partner can end an agreement. */
export function endAgreement(deps: UsDeps, memberId: string, id: string) {
  return withAgreement(deps, memberId, id, async (tx) => {
    await tx`update shared.agreements set status = 'ended' where id = ${id}`;
    return { ok: true, value: { status: "ended" } };
  });
}

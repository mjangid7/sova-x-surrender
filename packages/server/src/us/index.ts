import { bearer } from "../auth";
import { asMember } from "../db";
import { featureEnabled, featureUnavailable } from "../entitlements";
import { corsHeaders, errors, json, routePath } from "../http";
import {
  acceptAgreement,
  createAgreement,
  declineAgreement,
  editAgreement,
  endAgreement,
  listAgreements,
  reviewAgreement,
} from "./agreements";
import type { UsDeps } from "./deps";
import {
  answerWeekly,
  completeWeekly,
  getWeekly,
  listAppreciations,
  scheduleWeekly,
  sendAppreciation,
} from "./rhythm";
import {
  acceptInvite,
  createInvite,
  FREE_ACTIVE_AGREEMENTS,
  FREE_TOPICS_PER_MONTH,
  getComparison,
  hasPlan,
  leaveSpace,
  loadPastSpace,
  loadSpace,
  partnerOf,
  previewInvite,
  setCompareConsent,
  sideOf,
  usage,
  firstName,
} from "./space";
import {
  continueTopic,
  getTopic,
  listTopics,
  openTopic,
  postTopicMessage,
  setTopicStatus,
} from "./topics";

export type { UsDeps } from "./deps";
export { hashToken } from "./space";

const UUID = "([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})";
const TOKEN = "([A-Za-z0-9_-]{16,64})";

async function body(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return undefined;
  }
}

/** GET /us/space: everything the shared space screen shows, in one call. */
async function getSpace(deps: UsDeps, memberId: string) {
  return json(
    await asMember(deps.sql, memberId, async (tx) => {
      const space = await loadSpace(tx, memberId);
      if (!space) {
        // Kept to read: the agreements and notes of a space that closed.
        const past = await loadPastSpace(tx, memberId);
        return {
          space: null,
          topics: [],
          agreements: [],
          appreciations: [],
          past: past
            ? {
                closedAt: past.closedAt,
                agreements: (
                  await listAgreements(tx, past.space.id, sideOf(past.space, memberId), memberId)
                ).filter((a) => a.acceptedByMe && a.acceptedByPartner),
                appreciations: await listAppreciations(tx, past.space.id, memberId),
              }
            : null,
        };
      }
      const plan = await hasPlan(tx, space.id);
      const used = await usage(tx, space.id);
      const partner = partnerOf(space, memberId);
      const [invite] = partner
        ? []
        : await tx<{ expires_at: Date }[]>`
            select expires_at from shared.invites
             where space_id = ${space.id} and accepted_at is null and expires_at > now()
             order by created_at desc limit 1`;
      const shares = await tx<{ member_id: string }[]>`
        select member_id from shared.expectation_shares where space_id = ${space.id}`;
      return {
        space: {
          id: space.id,
          createdAt: space.createdAt,
          partner: partner ? { name: firstName(partner.name) } : null,
          pendingInviteExpiresAt: invite?.expires_at ?? null,
          plan,
          limits: {
            topicsThisMonth: used.topics,
            topicsPerMonth: plan ? null : FREE_TOPICS_PER_MONTH,
            activeAgreements: used.agreements,
            activeAgreementsMax: plan ? null : FREE_ACTIVE_AGREEMENTS,
          },
          compare: {
            meAgreed: shares.some((s) => s.member_id === memberId),
            partnerAgreed: shares.some((s) => s.member_id !== memberId),
          },
        },
        topics: await listTopics(tx, space.id, memberId),
        agreements: await listAgreements(tx, space.id, sideOf(space, memberId), memberId),
        appreciations: await listAppreciations(tx, space.id, memberId),
      };
    }),
  );
}

/**
 * The `us` server function: the shared space of a couple. It connects as mediator_service,
 * which has no rights on the private schema, and never imports private data access
 * (an ESLint rule enforces that; 05-security-and-privacy.md, layer 3).
 */
export function createUsHandler(deps: UsDeps): (request: Request) => Promise<Response> {
  return async (request) => {
    if (request.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
    // Phase gate (issue #9): Us is unreachable server-side until us_enabled
    // is flipped by operations, whatever the app shows. Fails closed.
    if (!(await featureEnabled(deps.sql, "us_enabled"))) return featureUnavailable("us");
    const token = bearer(request);
    const session = token ? await deps.verify(token) : null;
    if (!session) return errors.unauthorised();
    const member = session.memberId;
    const url = new URL(request.url);
    const path = routePath(url, "us");
    const route = `${request.method} ${path}`;
    let m: RegExpMatchArray | null;
    const id = (pattern: string) =>
      (m = route.match(new RegExp(`^${pattern}$`))) && (m[1] as string);
    let target: string | null;

    try {
      if (route === "GET /space") return await getSpace(deps, member);
      if (route === "POST /space/leave") return await leaveSpace(deps, member);
      if (route === "POST /invites") return await createInvite(deps, member, await body(request));
      if ((target = id(`GET /invites/${TOKEN}`))) return await previewInvite(deps, member, target);
      if ((target = id(`POST /invites/${TOKEN}/accept`)))
        return await acceptInvite(deps, member, target);

      if (route === "GET /compare") return await getComparison(deps, member);
      if (route === "POST /compare/agree") return await setCompareConsent(deps, member, true);
      if (route === "DELETE /compare/agree") return await setCompareConsent(deps, member, false);

      if (route === "POST /topics") return await openTopic(deps, member, await body(request));
      if ((target = id(`GET /topics/${UUID}`))) return await getTopic(deps, member, target);
      if ((target = id(`POST /topics/${UUID}/messages`)))
        return await postTopicMessage(deps, member, target, await body(request));
      if ((target = id(`POST /topics/${UUID}/continue`)))
        return continueTopic(deps, member, target);
      if ((target = id(`POST /topics/${UUID}/resume`)))
        return await setTopicStatus(deps, member, target, "resume");
      if ((target = id(`POST /topics/${UUID}/close`)))
        return await setTopicStatus(deps, member, target, "close");

      if (route === "POST /agreements")
        return await createAgreement(deps, member, await body(request));
      if ((target = id(`PUT /agreements/${UUID}`)))
        return await editAgreement(deps, member, target, await body(request));
      if ((target = id(`POST /agreements/${UUID}/accept`)))
        return await acceptAgreement(deps, member, target);
      if ((target = id(`POST /agreements/${UUID}/decline`)))
        return await declineAgreement(deps, member, target);
      if ((target = id(`POST /agreements/${UUID}/review`)))
        return await reviewAgreement(deps, member, target, await body(request));
      if ((target = id(`POST /agreements/${UUID}/end`)))
        return await endAgreement(deps, member, target);

      if (route === "POST /appreciations")
        return await sendAppreciation(deps, member, await body(request));

      if (route === "GET /weekly") return await getWeekly(deps, member);
      if (route === "PUT /weekly/schedule")
        return await scheduleWeekly(deps, member, await body(request));
      if (route === "PUT /weekly/answers")
        return await answerWeekly(deps, member, await body(request));
      if (route === "POST /weekly/complete")
        return await completeWeekly(deps, member, await body(request));
      return errors.notFound();
    } catch (error) {
      deps.log(
        "us_error",
        {
          route: route
            .replace(new RegExp(UUID, "g"), ":id")
            .replace(new RegExp(TOKEN, "g"), ":token"),
          error: error instanceof Error ? error.name : "unknown",
        },
        error,
      );
      return json({ error: "server_error" }, 500);
    }
  };
}

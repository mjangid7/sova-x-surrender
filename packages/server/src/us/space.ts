import { CONSENT_VERSION, FREE_LIMITS, messages as translations } from "@sova/shared";
import { z } from "zod";
import { asMember, type TransactionSql } from "../db";
import { errors, json } from "../http";
import type { UsDeps } from "./deps";

/** Errors raised by the shared-schema functions that the app can act on. */
const KNOWN = new Set([
  "already_paired",
  "invite_not_found",
  "invite_used",
  "invite_expired",
  "invite_closed",
  "own_invite",
]);

export function knownError(error: unknown): string | null {
  const message = error instanceof Error ? error.message : "";
  return KNOWN.has(message) ? message : null;
}

export interface SpaceMember {
  id: string;
  name: string;
  language: "en" | "hi";
  joinedAt: Date;
}

export interface Space {
  id: string;
  createdAt: Date;
  /** In joining order: the first is "a" on agreements and weekly check-ins. */
  members: SpaceMember[];
}

export const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? name;

/** The acting member's active space, or null. Row-level security limits it to theirs. */
export async function loadSpace(tx: TransactionSql, memberId: string): Promise<Space | null> {
  const [space] = await tx<{ id: string; created_at: Date }[]>`
    select s.id, s.created_at from shared.spaces s
      join shared.space_members m on m.space_id = s.id
     where m.member_id = ${memberId} and s.status = 'active'`;
  if (!space) return null;
  const members = await tx<SpaceMember[]>`
    select m.member_id as id, p.display_name as name, p.language, m.joined_at as "joinedAt"
      from shared.space_members m join core.profiles p on p.id = m.member_id
     where m.space_id = ${space.id} order by m.joined_at, m.member_id`;
  return { id: space.id, createdAt: space.created_at, members };
}

export function sideOf(space: Space, memberId: string): "a" | "b" {
  return space.members[0]?.id === memberId ? "a" : "b";
}

export function partnerOf(space: Space, memberId: string): SpaceMember | null {
  return space.members.find((m) => m.id !== memberId) ?? null;
}

export async function hasPlan(tx: TransactionSql, spaceId: string): Promise<boolean> {
  const [row] = await tx<{ ok: boolean }[]>`select shared.space_has_plan(${spaceId}::uuid) as ok`;
  return row?.ok ?? false;
}

export async function isRestricted(tx: TransactionSql, memberId: string): Promise<boolean> {
  const [row] = await tx<{ under_review: boolean }[]>`
    select under_review from core.profiles where id = ${memberId}`;
  return row?.under_review ?? true;
}

export type Notice = "partnerJoined" | "turn" | "appreciation" | "agreement" | "spaceClosed";

/**
 * Tells the partner something happened, in generic words only: a notification can be
 * seen by anyone holding the phone. Failure to notify never fails the request.
 */
export async function notifyPartner(
  deps: UsDeps,
  memberId: string,
  spaceId: string,
  notice: Notice,
  /** The in-app path a tap on the notification opens. */
  url = "/us",
): Promise<void> {
  try {
    const tokens = await asMember(
      deps.sql,
      memberId,
      (tx) => tx<{ language: "en" | "hi"; token: string }[]>`
        select language, token from shared.partner_push_tokens(${spaceId}::uuid)`,
    );
    if (!tokens.length) return;
    await deps.sendPush(
      tokens.map((t) => {
        const n = translations[t.language].notifications;
        return {
          to: t.token,
          title: n[`${notice}Title`],
          body: n[`${notice}Body`],
          data: { url },
        };
      }),
    );
  } catch (error) {
    deps.log(
      "push_failed",
      { notice, error: error instanceof Error ? error.name : "unknown" },
      error,
    );
  }
}

// Free tier (FR-CM-3, numbers in @sova/shared FREE_LIMITS): one mediated
// conversation a month, up to three agreements in force, no weekly check-in.
export const FREE_TOPICS_PER_MONTH = FREE_LIMITS.topicsPerMonth;
export const FREE_ACTIVE_AGREEMENTS = FREE_LIMITS.activeAgreements;

export async function usage(tx: TransactionSql, spaceId: string) {
  const [row] = await tx<{ topics: number; agreements: number }[]>`
    select
      (select count(*)::int from shared.topics
        where space_id = ${spaceId}
          and created_at >= date_trunc('month', now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata'
      ) as topics,
      (select count(*)::int from shared.agreements
        where space_id = ${spaceId} and status in ('active', 'needs_change')) as agreements`;
  return row ?? { topics: 0, agreements: 0 };
}

// Invitations --------------------------------------------------------------------------

const TOKEN_BYTES = 24;

function base64url(bytes: Uint8Array): string {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export async function hashToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export const inviteInput = z.object({
  message: z.string().trim().max(500).optional(),
});

/**
 * POST /us/invites: a single-use link that expires in seven days. Only its hash is stored
 * (05-security-and-privacy.md, "Invite link misuse"). The app shares it by WhatsApp or SMS.
 */
export async function createInvite(deps: UsDeps, memberId: string, body: unknown) {
  const parsed = inviteInput.safeParse(body ?? {});
  if (!parsed.success) return errors.invalid(parsed.error.issues.map((i) => i.path.join(".")));
  const token = base64url(crypto.getRandomValues(new Uint8Array(TOKEN_BYTES)));
  const hash = await hashToken(token);
  try {
    const invite = await asMember(deps.sql, memberId, async (tx) => {
      if (await isRestricted(tx, memberId)) return null;
      const [space] = await tx<{ id: string }[]>`select shared.start_space() as id`;
      const [row] = await tx<{ expires_at: Date }[]>`
        insert into shared.invites (space_id, token_hash, message)
        values (${space?.id as string}, ${hash}, ${parsed.data.message || null})
        returning expires_at`;
      return { spaceId: space?.id as string, expiresAt: row?.expires_at };
    });
    if (!invite) return json({ error: "restricted" }, 403);
    return json(
      {
        token,
        url: `${deps.siteUrl.replace(/\/+$/, "")}/u/${token}`,
        expiresAt: invite.expiresAt,
        spaceId: invite.spaceId,
      },
      201,
    );
  } catch (error) {
    const known = knownError(error);
    if (known) return errors.conflict(known);
    throw error;
  }
}

/** GET /us/invites/:token: what the invited partner sees before accepting. */
export async function previewInvite(deps: UsDeps, memberId: string, token: string) {
  const hash = await hashToken(token);
  const [row] = await asMember(
    deps.sql,
    memberId,
    (tx) =>
      tx<
        { inviter_name: string | null; message: string | null; expires_at: Date; state: string }[]
      >`select * from shared.invite_preview(${hash})`,
  );
  if (!row) return errors.notFound();
  return json({
    inviterName: row.inviter_name,
    message: row.message,
    expiresAt: row.expires_at,
    state: row.state,
  });
}

/** POST /us/invites/:token/accept: joins the space. The inviter is told, in generic words. */
export async function acceptInvite(deps: UsDeps, memberId: string, token: string) {
  const hash = await hashToken(token);
  try {
    const spaceId = await asMember(deps.sql, memberId, async (tx) => {
      if (await isRestricted(tx, memberId)) return null;
      const [row] = await tx<{ id: string }[]>`select shared.accept_invite(${hash}) as id`;
      return row?.id ?? null;
    });
    if (!spaceId) return json({ error: "restricted" }, 403);
    await notifyPartner(deps, memberId, spaceId, "partnerJoined");
    return json({ spaceId });
  } catch (error) {
    const known = knownError(error);
    if (known === "invite_not_found") return errors.notFound();
    if (known) return errors.conflict(known);
    throw error;
  }
}

/**
 * POST /us/space/leave: closes the space for both. Private data is untouched, and the
 * partner keeps a read-only copy of the agreements and notes. The partner is told first,
 * while the space is still active and their phone can be found.
 */
export async function leaveSpace(deps: UsDeps, memberId: string) {
  const spaceId = await asMember(
    deps.sql,
    memberId,
    async (tx) => (await loadSpace(tx, memberId))?.id ?? null,
  );
  if (!spaceId) return errors.notFound();
  await notifyPartner(deps, memberId, spaceId, "spaceClosed");
  const left = await asMember(deps.sql, memberId, async (tx) => {
    const space = await loadSpace(tx, memberId);
    if (!space) return false;
    await tx`select shared.leave_space(${space.id}::uuid)`;
    return true;
  });
  return left ? json({ left: true }) : errors.notFound();
}

/**
 * The most recent space this member was in that has closed, because they or their partner
 * left or deleted their account. Row-level security still lets a member read a closed
 * space they belonged to.
 */
export async function loadPastSpace(
  tx: TransactionSql,
  memberId: string,
): Promise<{ space: Space; closedAt: Date } | null> {
  const [row] = await tx<{ id: string; created_at: Date; closed_at: Date }[]>`
    select s.id, s.created_at, s.closed_at from shared.spaces s
      join shared.space_members m on m.space_id = s.id
     where m.member_id = ${memberId} and s.status = 'closed'
     order by s.closed_at desc nulls last limit 1`;
  if (!row) return null;
  const members = await tx<SpaceMember[]>`
    select m.member_id as id, p.display_name as name, p.language, m.joined_at as "joinedAt"
      from shared.space_members m join core.profiles p on p.id = m.member_id
     where m.space_id = ${row.id} order by m.joined_at, m.member_id`;
  return { space: { id: row.id, createdAt: row.created_at, members }, closedAt: row.closed_at };
}

// Comparing expectations ---------------------------------------------------------------

/** POST /us/compare/agree and DELETE /us/compare/agree: this member's consent to compare. */
export async function setCompareConsent(deps: UsDeps, memberId: string, agree: boolean) {
  const ok = await asMember(deps.sql, memberId, async (tx) => {
    const space = await loadSpace(tx, memberId);
    if (!space) return false;
    if (agree)
      await tx`insert into shared.expectation_shares (space_id, member_id)
               values (${space.id}, ${memberId}) on conflict do nothing`;
    else
      await tx`delete from shared.expectation_shares
                where space_id = ${space.id} and member_id = ${memberId}`;
    // The ledger is the consent record; expectation_shares stays the
    // enforcement row the comparison function checks. Same transaction, so
    // the two never disagree.
    await tx`select core.record_consent(
      'expectations_compare', ${agree ? "granted" : "revoked"}, ${CONSENT_VERSION},
      'us_compare', 'partner', ${space.id}::uuid)`;
    return true;
  });
  return ok ? json({ agreed: agree }) : errors.notFound();
}

/**
 * GET /us/compare: where the two agree and differ, shown only after both agreed. Each
 * difference is a suggested topic (01-product-plan.md, "Compare expectations").
 */
export async function getComparison(deps: UsDeps, memberId: string) {
  const result = await asMember(deps.sql, memberId, async (tx) => {
    const space = await loadSpace(tx, memberId);
    if (!space) return null;
    const shares = await tx<{ member_id: string }[]>`
      select member_id from shared.expectation_shares where space_id = ${space.id}`;
    const meAgreed = shares.some((s) => s.member_id === memberId);
    const partnerAgreed = shares.some((s) => s.member_id !== memberId);
    const areas =
      meAgreed && partnerAgreed
        ? await tx<
            {
              area: string;
              myStance: string;
              partnerStance: string;
              myNonNegotiable: boolean;
              partnerNonNegotiable: boolean;
              aligned: boolean;
            }[]
          >`
          select area, my_stance as "myStance", partner_stance as "partnerStance",
                 my_non_negotiable as "myNonNegotiable", partner_non_negotiable as "partnerNonNegotiable",
                 aligned
            from shared.compare_expectations(${space.id}::uuid)`
        : [];
    return {
      meAgreed,
      partnerAgreed,
      areas,
      suggestedTopics: areas.filter((a) => !a.aligned).map((a) => a.area),
    };
  });
  return result ? json(result) : errors.notFound();
}

/** A one-line summary of the comparison for the mediator, e.g. "money: differ". */
export async function comparisonSummary(tx: TransactionSql, space: Space): Promise<string | null> {
  const shares = await tx<{ n: number }[]>`
    select count(*)::int as n from shared.expectation_shares where space_id = ${space.id}`;
  if ((shares[0]?.n ?? 0) < 2) return null;
  const rows = await tx<{ area: string; aligned: boolean }[]>`
    select area, aligned from shared.compare_expectations(${space.id}::uuid)`;
  if (!rows.length) return null;
  return rows
    .map((r) => `${r.area.replace(/_/g, " ")}: ${r.aligned ? "aligned" : "differ"}`)
    .join("; ");
}

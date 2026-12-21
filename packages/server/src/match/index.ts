import { classifySafety, type LanguageModel } from "@sova/ai";
import { CONSENT_VERSION, expectationAreas, messages as translations } from "@sova/shared";
import { z } from "zod";
import { bearer, type VerifyToken } from "../auth";
import type { Envelope } from "../crypto";
import { asMember, type Sql, type TransactionSql } from "../db";
import { featureEnabled, featureUnavailable } from "../entitlements";
import { corsHeaders, errors, json, routePath } from "../http";
import type { Logger } from "../log";
import type { SendPush } from "../push";
import { hashToken } from "../us/space";

/** Starts an ID check with the licensed provider and returns where to send the member. */
export interface VerificationProvider {
  readonly name: string;
  start(memberId: string): Promise<{ ref: string; url: string | null }>;
}

/** Development only: no provider, and the check can be completed from the app. */
export const devVerification: VerificationProvider = {
  name: "development",
  start: async () => ({ ref: `dev-${crypto.randomUUID()}`, url: null }),
};

export interface MatchDeps {
  /** Connected as match_service: core names, the match schema, never private or shared. */
  sql: Sql;
  model: LanguageModel;
  envelope: Envelope;
  verify: VerifyToken;
  sendPush: SendPush;
  log: Logger;
  provider: VerificationProvider;
  /**
   * Environment kill-switch (MATCH_ENABLED). Match also needs the
   * match_enabled feature flag on (issue #9): both must be on, either
   * alone keeps Match unreachable.
   */
  enabled: boolean;
  /** Allows POST /verification/dev-complete. Local only; refused at boot elsewhere. */
  devVerification: boolean;
  /** Deployment environment; anything but "local" refuses development verification. */
  environment: "local" | "staging" | "production";
  siteUrl: string;
}

const UUID = "([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})";
const TOKEN = "([A-Za-z0-9_-]{16,64})";
const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? name;

async function body(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return undefined;
  }
}

function token(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

// Status and profile ----------------------------------------------------------------------

/** GET /match/status: what stands between this member and their first suggestions. */
async function getStatus(deps: MatchDeps, memberId: string) {
  return json(
    await asMember(deps.sql, memberId, async (tx) => {
      const [row] = await tx<
        {
          age: number;
          relationship_status: string;
          under_review: boolean;
          verification: string | null;
          city: string | null;
          gender: string | null;
          seeking: string | null;
          min_age: number | null;
          max_age: number | null;
          about: string | null;
          open: boolean | null;
          unlocked: boolean | null;
          eligible: boolean;
          member: boolean;
          answered: number;
        }[]
      >`
        select extract(year from age(now() at time zone 'Asia/Kolkata', p.date_of_birth))::int as age,
               p.relationship_status, p.under_review,
               v.status as verification, mp.city, mp.gender, mp.seeking, mp.min_age, mp.max_age,
               mp.about, mp.open, c.unlocked_at is not null as unlocked,
               match.is_eligible(p.id) as eligible, match.has_membership(p.id) as member,
               (select count(*)::int from core.expectation_answers e where e.member_id = p.id) as answered
          from core.profiles p
          left join match.verifications v on v.member_id = p.id
          left join match.profiles mp on mp.member_id = p.id
          left join match.cities c on c.city = mp.city
         where p.id = ${memberId}`;
      if (!row) return { error: "no_profile" };
      return {
        eligible: row.eligible,
        checks: {
          age: row.age >= 24,
          status: ["single", "separated", "divorced"].includes(row.relationship_status),
          expectations: row.answered >= 5,
          verified: row.verification === "verified",
          profile: !!row.city,
          cityOpen: !!row.unlocked,
          notRestricted: !row.under_review,
          membership: row.member,
        },
        verification: row.verification,
        profile: row.city
          ? {
              city: row.city,
              gender: row.gender,
              seeking: row.seeking,
              minAge: row.min_age,
              maxAge: row.max_age,
              about: row.about,
              open: row.open,
            }
          : null,
      };
    }),
  );
}

const profileInput = z.object({
  city: z
    .string()
    .trim()
    .min(2)
    .max(60)
    .transform((c) => c.toLowerCase()),
  gender: z.enum(["woman", "man"]),
  seeking: z.enum(["woman", "man"]),
  minAge: z.number().int().min(24).max(60).default(24),
  maxAge: z.number().int().min(24).max(60).default(40),
  about: z.string().trim().max(500).optional(),
  open: z.boolean().default(true),
});

/** PUT /match/profile: city, who they are looking for, and a few words. No photos yet. */
async function putProfile(deps: MatchDeps, memberId: string, input: unknown) {
  const parsed = profileInput.safeParse(input);
  if (!parsed.success || parsed.data.minAge > parsed.data.maxAge)
    return errors.invalid(
      parsed.success ? ["minAge"] : parsed.error.issues.map((i) => i.path.join(".")),
    );
  const p = parsed.data;
  await asMember(deps.sql, memberId, async (tx) => {
    await tx`insert into match.cities (city) values (${p.city}) on conflict do nothing`;
    await tx`
      insert into match.profiles (member_id, city, gender, seeking, min_age, max_age, about, open, updated_at)
      values (${memberId}, ${p.city}, ${p.gender}, ${p.seeking}, ${p.minAge}, ${p.maxAge}, ${p.about ?? null}, ${p.open}, now())
      on conflict (member_id) do update set
        city = excluded.city, gender = excluded.gender, seeking = excluded.seeking,
        min_age = excluded.min_age, max_age = excluded.max_age, about = excluded.about,
        open = excluded.open, updated_at = now()`;
  });
  return json({ saved: true });
}

/** POST /match/verification: hands the member to the ID provider. */
async function startVerification(deps: MatchDeps, memberId: string) {
  const started = await deps.provider.start(memberId);
  await asMember(
    deps.sql,
    memberId,
    (tx) => tx`select match.start_verification(${deps.provider.name}, ${started.ref})`,
  );
  return json({ url: started.url, development: deps.provider.name === "development" });
}

// Suggestions -------------------------------------------------------------------------------

interface SuggestionRow {
  id: string;
  a: string;
  b: string;
  week: string;
  score: number;
  aligned_areas: string[];
  differing_areas: string[];
  a_response: "interested" | "pass" | null;
  b_response: "interested" | "pass" | null;
  conversation_id: string | null;
  other_name: string;
  other_age: number;
  other_status: string;
  other_city: string | null;
  other_about: string | null;
  other_verified: boolean;
}

async function loadSuggestions(tx: TransactionSql, memberId: string, id?: string) {
  return tx<SuggestionRow[]>`
    select s.id, s.a, s.b, to_char(s.week, 'YYYY-MM-DD') as week, s.score,
           s.aligned_areas::text[] as aligned_areas, s.differing_areas::text[] as differing_areas,
           s.a_response, s.b_response, c.id as conversation_id,
           p.display_name as other_name,
           extract(year from age(now() at time zone 'Asia/Kolkata', p.date_of_birth))::int as other_age,
           p.relationship_status as other_status, mp.city as other_city, mp.about as other_about,
           true as other_verified
      from match.suggestions s
      join core.profiles p on p.id = case when s.a = ${memberId} then s.b else s.a end
      left join match.profiles mp on mp.member_id = p.id
      left join match.conversations c on c.suggestion_id = s.id
     where ${memberId} in (s.a, s.b)
       and (${id ?? null}::uuid is null or s.id = ${id ?? null}::uuid)
       and not exists (select 1 from match.blocks bl where bl.blocker = ${memberId} and bl.blocked = p.id)
     order by s.week desc, s.score desc
     limit 30`;
}

function suggestionView(s: SuggestionRow, memberId: string) {
  const mine = s.a === memberId ? s.a_response : s.b_response;
  const theirs = s.a === memberId ? s.b_response : s.a_response;
  return {
    id: s.id,
    week: s.week,
    // Expectations before photos (rule 7): the fit comes first.
    fit: { score: s.score, aligned: s.aligned_areas, differing: s.differing_areas },
    person: {
      firstName: firstName(s.other_name),
      age: s.other_age,
      relationshipStatus: s.other_status,
      city: s.other_city,
      about: s.other_about,
      verified: s.other_verified,
    },
    myResponse: mine,
    // The other side's answer is shown only when it is mutual, so a pass never stings.
    mutual: mine === "interested" && theirs === "interested",
    conversationId: s.conversation_id,
  };
}

/** GET /match/suggestions: this week's few, and earlier ones still in play. */
async function getSuggestions(deps: MatchDeps, memberId: string) {
  const result = await asMember(deps.sql, memberId, async (tx) => {
    const [ok] = await tx<
      { eligible: boolean }[]
    >`select match.is_eligible(${memberId}::uuid) as eligible`;
    if (!ok?.eligible) return null;
    return (await loadSuggestions(tx, memberId)).map((s) => suggestionView(s, memberId));
  });
  if (!result) return json({ error: "not_eligible" }, 403);
  return json({ suggestions: result });
}

const respondInput = z.object({ response: z.enum(["interested", "pass"]) });

/**
 * POST /match/suggestions/:id/respond. When both are interested, a conversation opens on
 * the areas where the two differ (guided first conversation).
 */
async function respond(deps: MatchDeps, memberId: string, id: string, input: unknown) {
  const parsed = respondInput.safeParse(input);
  if (!parsed.success) return errors.invalid();
  const outcome = await asMember(deps.sql, memberId, async (tx) => {
    const [eligible] = await tx<
      { ok: boolean }[]
    >`select match.is_eligible(${memberId}::uuid) as ok`;
    if (!eligible?.ok) return { error: json({ error: "not_eligible" }, 403) };
    const [s] = await tx<SuggestionRow[]>`
      select id, a, b, a_response, b_response,
             aligned_areas::text[] as aligned_areas, differing_areas::text[] as differing_areas
        from match.suggestions where id = ${id} for update`;
    if (!s) return { error: errors.notFound() };
    const side = s.a === memberId ? "a" : "b";
    if (side === "a")
      await tx`update match.suggestions set a_response = ${parsed.data.response} where id = ${id}`;
    else
      await tx`update match.suggestions set b_response = ${parsed.data.response} where id = ${id}`;
    const theirs = side === "a" ? s.b_response : s.a_response;
    let conversationId: string | null = null;
    if (parsed.data.response === "interested" && theirs === "interested") {
      const [c] = await tx<{ id: string }[]>`
        insert into match.conversations (suggestion_id) values (${id})
        on conflict (suggestion_id) do update set suggestion_id = excluded.suggestion_id returning id`;
      conversationId = c?.id ?? null;
      const areas = s.differing_areas.length ? s.differing_areas : s.aligned_areas;
      await tx`insert into match.messages (conversation_id, kind, body)
               values (${conversationId}, 'guide', ${JSON.stringify({ areas: areas.slice(0, 3) })})`;
    }
    return { conversationId };
  });
  if ("error" in outcome && outcome.error) return outcome.error;
  if (outcome.conversationId) await notifyOther(deps, memberId, id, "match");
  return json({ response: parsed.data.response, conversationId: outcome.conversationId ?? null });
}

async function notifyOther(
  deps: MatchDeps,
  memberId: string,
  suggestionId: string,
  notice: "match" | "family",
) {
  try {
    const tokens = await asMember(
      deps.sql,
      memberId,
      (tx) => tx<{ language: "en" | "hi"; token: string }[]>`
        select language, token from match.other_push_tokens(${suggestionId}::uuid)`,
    );
    if (tokens.length)
      await deps.sendPush(
        tokens.map((t) => {
          const n = translations[t.language].notifications;
          return { to: t.token, title: n[`${notice}Title`], body: n[`${notice}Body`] };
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

// Conversations ---------------------------------------------------------------------------

async function loadConversation(tx: TransactionSql, memberId: string, id: string) {
  const [c] = await tx<
    {
      id: string;
      suggestion_id: string;
      status: "open" | "closed" | "coupled";
      a_wants_couple: boolean;
      b_wants_couple: boolean;
      a: string;
      b: string;
    }[]
  >`
    select c.*, s.a, s.b from match.conversations c join match.suggestions s on s.id = c.suggestion_id
     where c.id = ${id}`;
  if (!c) return null;
  return {
    ...c,
    side: (c.a === memberId ? "a" : "b") as "a" | "b",
    other: c.a === memberId ? c.b : c.a,
  };
}

/** GET /match/conversations/:id: messages, guide lines and family-sharing requests. */
async function getConversation(deps: MatchDeps, memberId: string, id: string) {
  const result = await asMember(deps.sql, memberId, async (tx) => {
    const c = await loadConversation(tx, memberId, id);
    if (!c) return null;
    const rows = await tx<
      {
        id: string;
        kind: "member" | "guide";
        author_id: string | null;
        body: string;
        created_at: Date;
      }[]
    >`select id, kind, author_id, body, created_at from match.messages
       where conversation_id = ${id} order by created_at limit 300`;
    const messages = [];
    for (const r of rows)
      messages.push(
        r.kind === "guide"
          ? {
              id: r.id,
              author: "guide",
              areas: (JSON.parse(r.body) as { areas: string[] }).areas,
              createdAt: r.created_at,
            }
          : {
              id: r.id,
              author: r.author_id === memberId ? "me" : "them",
              text: await deps.envelope.decrypt(r.body),
              createdAt: r.created_at,
            },
      );
    const links = await tx<
      {
        id: string;
        requester: string;
        consented_at: Date | null;
        declined_at: Date | null;
        expires_at: Date | null;
      }[]
    >`select id, requester, consented_at, declined_at, expires_at from match.family_links
       where suggestion_id = ${c.suggestion_id} order by created_at desc`;
    const [suggestion] = await loadSuggestions(tx, memberId, c.suggestion_id);
    return {
      id: c.id,
      status: c.status,
      suggestion: suggestion ? suggestionView(suggestion, memberId) : null,
      iWantCouple: c.side === "a" ? c.a_wants_couple : c.b_wants_couple,
      theyWantCouple: c.side === "a" ? c.b_wants_couple : c.a_wants_couple,
      messages,
      familyLinks: links.map((l) => ({
        id: l.id,
        mine: l.requester === memberId,
        state: l.declined_at
          ? "declined"
          : !l.consented_at
            ? "awaiting_consent"
            : l.expires_at && l.expires_at < new Date()
              ? "expired"
              : "shared",
        expiresAt: l.expires_at,
      })),
    };
  });
  return result ? json(result) : errors.notFound();
}

const messageInput = z.object({ message: z.string().trim().min(1).max(2000) });

/**
 * POST /match/conversations/:id/messages. Every message passes the safety check first; a
 * flagged one is never delivered. Threats or control are reported automatically, so a
 * pattern removes the account (docs/prd-and-roadmap.md).
 */
async function postMessage(deps: MatchDeps, memberId: string, id: string, input: unknown) {
  const parsed = messageInput.safeParse(input);
  if (!parsed.success) return errors.invalid();
  const pre = await asMember(deps.sql, memberId, async (tx) => {
    const c = await loadConversation(tx, memberId, id);
    if (!c) return null;
    const [me] = await tx<{ under_review: boolean; language: "en" | "hi" }[]>`
      select under_review, language from core.profiles where id = ${memberId}`;
    return { c, me };
  });
  if (!pre) return errors.notFound();
  if (pre.c.status !== "open") return errors.conflict("conversation_closed");
  if (pre.me?.under_review) return json({ error: "restricted" }, 403);
  const verdict = await classifySafety(deps.model, {
    message: parsed.data.message,
    context: [],
    setting: "match",
  });
  const result = await asMember(deps.sql, memberId, async (tx) => {
    const log = (action: string) =>
      tx`select ops.log_safety_event(${memberId}::uuid, 'match', ${verdict.category}, ${action})`;
    switch (verdict.category) {
      case "none": {
        const encrypted = await deps.envelope.encrypt(parsed.data.message);
        const [row] = await tx<{ id: string }[]>`
          insert into match.messages (conversation_id, kind, author_id, body)
          values (${id}, 'member', ${memberId}, ${encrypted}) returning id`;
        return { sent: true, id: row?.id };
      }
      case "partner_violence":
      case "partner_control":
        await log("not_delivered");
        return { sent: false, kind: "not_delivered" };
      case "self_harm":
        await tx`select private.leave_safety_note(${memberId}::uuid, 'self_harm')`;
        await log("not_delivered_noted");
        return { sent: false, kind: "self_harm" };
      case "under_18":
        await tx`select core.flag_under_review(${memberId}::uuid)`;
        await log("restricted");
        return { sent: false, kind: "restricted" };
      case "sexual_abusive":
        await log("asked_to_rephrase");
        return { sent: false, kind: "rephrase" };
      default:
        await log("holding_message");
        return { sent: false, kind: "holding" };
    }
  });
  if (result.sent) return json(result, 201);
  return json(result, 422);
}

/**
 * POST /match/conversations/:id/couple: "we are a couple now". When both have said so,
 * the conversation becomes a shared space in Us with the comparison already agreed.
 */
async function becomeCouple(deps: MatchDeps, memberId: string, id: string) {
  try {
    const result = await asMember(deps.sql, memberId, async (tx) => {
      const c = await loadConversation(tx, memberId, id);
      if (!c) return null;
      if (c.status !== "open") return { error: "conversation_closed" };
      if (c.side === "a")
        await tx`update match.conversations set a_wants_couple = true where id = ${id}`;
      else await tx`update match.conversations set b_wants_couple = true where id = ${id}`;
      const other = c.side === "a" ? c.b_wants_couple : c.a_wants_couple;
      if (!other) return { waiting: true };
      const [space] = await tx<{ id: string }[]>`select match.make_couple(${id}::uuid) as id`;
      return { spaceId: space?.id };
    });
    if (!result) return errors.notFound();
    if ("error" in result) return errors.conflict(result.error as string);
    return json(result);
  } catch (error) {
    if (error instanceof Error && error.message === "already_paired")
      return errors.conflict("already_paired");
    throw error;
  }
}

// Safety: block and report ----------------------------------------------------------------

const reportInput = z.object({
  suggestionId: z.uuid(),
  reason: z.enum(["disrespect", "fake", "harassment", "married", "underage", "other"]).optional(),
});

/** POST /match/block and /match/report: one tap. A report also blocks. */
async function blockOrReport(deps: MatchDeps, memberId: string, input: unknown, report: boolean) {
  const parsed = reportInput.safeParse(input);
  if (!parsed.success || (report && !parsed.data.reason)) return errors.invalid();
  const ok = await asMember(deps.sql, memberId, async (tx) => {
    const [s] = await tx<{ a: string; b: string }[]>`
      select a, b from match.suggestions where id = ${parsed.data.suggestionId}`;
    if (!s) return false;
    const other = s.a === memberId ? s.b : s.a;
    if (report)
      await tx`insert into match.reports (reporter, reported, reason)
               values (${memberId}, ${other}, ${parsed.data.reason as string})`;
    await tx`insert into match.blocks (blocker, blocked) values (${memberId}, ${other}) on conflict do nothing`;
    await tx`update match.conversations set status = 'closed'
              where suggestion_id = ${parsed.data.suggestionId} and status = 'open'`;
    return true;
  });
  return ok ? json({ done: true }) : errors.notFound();
}

// Family sharing ---------------------------------------------------------------------------

const familyInput = z.object({ suggestionId: z.uuid() });

/**
 * POST /match/family-links: ask to share this match's profile with family. The link is
 * returned now but shows nothing until the match agrees.
 */
async function requestFamilyLink(deps: MatchDeps, memberId: string, input: unknown) {
  const parsed = familyInput.safeParse(input);
  if (!parsed.success) return errors.invalid();
  const link = token();
  const hash = await hashToken(link);
  const ok = await asMember(deps.sql, memberId, async (tx) => {
    const [s] = await tx<{ a: string; b: string }[]>`
      select s.a, s.b from match.suggestions s join match.conversations c on c.suggestion_id = s.id
       where s.id = ${parsed.data.suggestionId}`;
    if (!s) return false;
    const subject = s.a === memberId ? s.b : s.a;
    await tx`insert into match.family_links (suggestion_id, requester, subject, token_hash)
             values (${parsed.data.suggestionId}, ${memberId}, ${subject}, ${hash})`;
    return true;
  });
  if (!ok) return errors.conflict("no_conversation");
  await notifyOther(deps, memberId, parsed.data.suggestionId, "family");
  return json({ url: `${deps.siteUrl.replace(/\/+$/, "")}/f/${link}` }, 201);
}

const consentInput = z.object({ consent: z.boolean() });

/** POST /match/family-links/:id/consent: the match decides. A yes lasts seven days. */
async function consentFamilyLink(deps: MatchDeps, memberId: string, id: string, input: unknown) {
  const parsed = consentInput.safeParse(input);
  if (!parsed.success) return errors.invalid();
  const rows = await asMember(deps.sql, memberId, async (tx) => {
    const updated = await tx<{ id: string; suggestion_id: string }[]>`
      update match.family_links
         set consented_at = case when ${parsed.data.consent} then now() end,
             declined_at = case when ${parsed.data.consent} then null else now() end,
             expires_at = case when ${parsed.data.consent} then now() + interval '7 days' end
       where id = ${id} and subject = ${memberId} returning id, suggestion_id`;
    // Mirror the decision into the consent ledger, same transaction. A
    // decline is a revocation row: history shows the member was asked.
    if (updated[0])
      await tx`select core.record_consent(
        'family_share_link', ${parsed.data.consent ? "granted" : "revoked"},
        ${CONSENT_VERSION}, 'match_family_link', 'family',
        ${updated[0].suggestion_id}::uuid)`;
    return updated;
  });
  return rows.length ? json({ consent: parsed.data.consent }) : errors.notFound();
}

/** GET /match/family/:token: the view-only page for parents. No login. */
async function familyView(deps: MatchDeps, link: string) {
  const hash = await hashToken(link);
  // Read through a security-definer function, acting for nobody.
  const [row] = await deps.sql<
    {
      first_name: string;
      age: number;
      city: string | null;
      about: string | null;
      verified: boolean;
      expectations: Record<string, string>;
    }[]
  >`select * from match.family_view(${hash})`;
  if (!row) return errors.notFound();
  const expectations = Object.fromEntries(
    expectationAreas.filter((a) => a in row.expectations).map((a) => [a, row.expectations[a]]),
  );
  return json({
    firstName: row.first_name,
    age: row.age,
    city: row.city,
    about: row.about,
    verified: row.verified,
    expectations,
  });
}

/**
 * The `match` server function (Release 3), off until MATCH_ENABLED is set and the
 * match_enabled feature flag is flipped on. It connects as match_service, which
 * cannot read private or shared data.
 */
export function createMatchHandler(deps: MatchDeps): (request: Request) => Promise<Response> {
  // Boot-time refusal, not convention: development verification (completable from the app,
  // no licensed provider) must never run in a deployed environment.
  if (
    deps.environment !== "local" &&
    (deps.devVerification || deps.provider.name === "development")
  )
    throw new Error(
      `Development verification is refused in ${deps.environment}; configure the licensed ID provider`,
    );
  return async (request) => {
    if (request.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
    if (!deps.enabled || !(await featureEnabled(deps.sql, "match_enabled")))
      return featureUnavailable("match");
    const url = new URL(request.url);
    const path = routePath(url, "match");
    const route = `${request.method} ${path}`;
    let m: RegExpMatchArray | null;
    const id = (pattern: string) =>
      (m = route.match(new RegExp(`^${pattern}$`))) && (m[1] as string);
    let target: string | null;

    try {
      if ((target = id(`GET /family/${TOKEN}`))) return await familyView(deps, target);

      const auth = bearer(request);
      const session = auth ? await deps.verify(auth) : null;
      if (!session) return errors.unauthorised();
      const member = session.memberId;

      if (route === "GET /status") return await getStatus(deps, member);
      if (route === "PUT /profile") return await putProfile(deps, member, await body(request));
      if (route === "POST /verification") return await startVerification(deps, member);
      if (route === "POST /verification/dev-complete") {
        if (!deps.devVerification) return errors.notFound();
        await asMember(
          deps.sql,
          member,
          (tx) => tx`update match.verifications set status = 'verified', verified_at = now()
                      where member_id = ${member} and provider = 'development'`,
        );
        return json({ verified: true });
      }
      if (route === "GET /suggestions") return await getSuggestions(deps, member);
      if ((target = id(`POST /suggestions/${UUID}/respond`)))
        return await respond(deps, member, target, await body(request));
      if ((target = id(`GET /conversations/${UUID}`)))
        return await getConversation(deps, member, target);
      if ((target = id(`POST /conversations/${UUID}/messages`)))
        return await postMessage(deps, member, target, await body(request));
      if ((target = id(`POST /conversations/${UUID}/couple`)))
        return await becomeCouple(deps, member, target);
      if (route === "POST /block")
        return await blockOrReport(deps, member, await body(request), false);
      if (route === "POST /report")
        return await blockOrReport(deps, member, await body(request), true);
      if (route === "POST /family-links")
        return await requestFamilyLink(deps, member, await body(request));
      if ((target = id(`POST /family-links/${UUID}/consent`)))
        return await consentFamilyLink(deps, member, target, await body(request));
      return errors.notFound();
    } catch (error) {
      deps.log(
        "match_error",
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

const verificationWebhook = z.object({ ref: z.string().min(1), verified: z.boolean() });

/**
 * The ID provider's callback, through the service role. The provider is chosen later
 * (an agreement with a licensed provider is a launch requirement); this accepts a small
 * signed-by-secret payload that an adapter for that provider will produce.
 */
export function createVerificationWebhook(deps: { sql: Sql; secret: string; log: Logger }) {
  return async (request: Request): Promise<Response> => {
    if (request.method !== "POST") return errors.notFound();
    const auth = (request.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
    if (!deps.secret || auth.length !== deps.secret.length) return errors.unauthorised();
    let diff = 0;
    for (let i = 0; i < auth.length; i += 1) diff |= auth.charCodeAt(i) ^ deps.secret.charCodeAt(i);
    if (diff !== 0) return errors.unauthorised();
    const parsed = verificationWebhook.safeParse(await body(request));
    if (!parsed.success) return errors.invalid();
    await deps.sql`select match.record_verification(${parsed.data.ref}, ${parsed.data.verified})`;
    deps.log("verification_result", { verified: parsed.data.verified });
    return json({ ok: true });
  };
}

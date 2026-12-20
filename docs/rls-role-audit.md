# RLS / role audit (Phase 0 issue #5)

Audited 2026-12-20 against all 15 migrations then on `main` (`704b3d3`),
applied sequentially. Fixes land in
`supabase/migrations/20261221000000_rls_role_audit.sql`; coverage lands in
`supabase/tests/14_rls_role_audit.test.sql` (70 assertions). Platform state
outside migrations (Supabase role attributes, exposed API schemas) is flagged
where it must be verified live.

## Headline

45 tables + 1 view across six schemas (`core` 9, `private` 8, `shared` 10,
`ops` 7, `match` 9, `content` 2). **All 45 have RLS enabled; none has FORCE
RLS.** `public` has no table grant and no schema usage anywhere. The privacy
wall held at the grant/policy layer: coach cannot reach `shared`, mediator and
match cannot reach `private` tables, anon reaches only published lessons and
published content changes. The gaps were around the edges: default privileges
missing on the two newer schemas, `service_role` over-granted, one unscoped
policy, author/consent forgery through service roles, and pgTAP coverage that
never exercised `match_service` live and swept only four of six schemas.

Legend: `s/i/u/d` select/insert/update/delete, `—` no grant, `†` grant with
no policy (RLS deny-all), `own` = acting member, `space` = space member.
RLS is on for every row. `service_role` = CRUD on core/private/shared/ops
(after this audit's migration; previously ALL), no table grant on match/content.

## Table matrix (after fixes)

### core

| Table | anon | auth | coach | mediator | match | Policies |
|---|---|---|---|---|---|---|
| profiles | — | s, i/u (9 cols) | s | s (4 cols) | s (6 cols) | auth own; coach acting; mediator acting-or-partner; match acting-or-suggested |
| expectation_answers | — | siud | s | — | s | auth own; coach/match acting |
| lessons | s | s | s | — | — | published only |
| push_tokens | — | sid | — | — | — | auth own |
| waitlist, quiz_results, waitlist_invites, site_events | — | — | — | — | — | no policies, deny-all (service-role only, intentional) |
| subscriptions | — | s (no txn id) | — | — | — | purchaser-or-space |

### private (policy: ALL to auth+coach, own; mediator/match no table grants)

| Table | auth | coach | Notes |
|---|---|---|---|
| coach_threads, coach_messages, checkins, reflections, coach_memory | sd | siud | app reads/deletes, coach writes |
| safety_notes | sd + u(seen_at) | siud | fixed-category note is the one wall crossing |
| lesson_progress | siud | siud | |
| app_state | — | siud | coach-only encrypted document |

### shared (mediator siud unless noted; coach no schema usage)

| Table | auth | Policies |
|---|---|---|
| spaces | s | space members |
| space_members | s | select space; insert mediator (acting-or-space) |
| invites | — | mediator, own spaces only (was `using (true)`, fixed) |
| expectation_shares | sid | space + restrictive own; mediator insert pinned to acting (fixed) |
| topics, topic_messages, agreements, weekly_checkins | s | space; topic-message authorship pinned (fixed) |
| appreciations | si | space + restrictive insert from acting |
| agreement_reviews | si | space via agreement, insert as acting |

View `shared.partner`: security_barrier, owner-run, auth select only, returns
partner id + display name for the active space, filtered on acting member.

### ops

`usage_daily, safety_events, audit_log, job_state, ai_cache, rate_hits,
idempotency_keys`: no grants, no policies, deny-all for every app/service
role. Access only via narrow SECURITY DEFINER functions + service_role.
Intentional and clean.

### match (match_service siud trimmed to policy commands; anon/public/service —)

| Table | auth | match_service policies |
|---|---|---|
| verifications | — | s own; u own + development provider |
| cities | s | s true; i locked defaults |
| profiles | — | s own-or-suggested; i/u/d own |
| suggestions | s | s/u either side; auth s either side (realtime) |
| conversations | s | ALL in-suggestion; auth s (realtime) |
| messages | s | ALL in-conversation; auth s (realtime); authorship pinned (fixed) |
| blocks | — | ALL blocker = acting |
| reports | — | i only, reporter = acting and reported suggested |
| family_links | — | ALL either party; insert requester = acting (fixed) |

### content

`items, revisions`: RLS on, no policies, no grants to any role. Only definer
`core.content_*` functions. Intentional.

## Schema usage (final)

| Schema | anon | auth | coach | mediator | match | service | public |
|---|---|---|---|---|---|---|---|
| core | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | — |
| private | — | ✓ | ✓ | ✓* | ✓* | ✓ | — |
| shared | — | ✓ | — | ✓ | — | ✓ | — |
| ops | — | — | ✓ | ✓ | ✓ | ✓ | — |
| match | — | ✓ | ✓ | — | ✓ | ✓ (fixed) | — |
| content | — | — | — | — | — | — | — |

\* Mediator/match private usage exists solely to execute
`private.leave_safety_note`; table grants are explicitly revoked and future
private tables get nothing by default.

## SECURITY DEFINER functions

54 definer functions (+9 invoker); every one sets `search_path = ''`. Execute
grants are revoked from public/anon/authenticated then granted narrowly, with
three exceptions found and fixed (`match.answers_fit`, `match.after_report`,
`content.track_edit` were PUBLIC-executable because `match`/`content` never
got locked-down default privileges).

Anon can execute only `core.content_changes` (published content; note it also
reveals kind/id/rev of unpublished items with data null — minor enumeration,
accepted for now) and invoker `core.acting_member`. Authenticated-executable
functions all check acting membership. Service functions that take a `member`
argument trust it without an acting check — safe only while service
credentials and server-side claim-setting are trustworthy; any direct DB
session as a service role can claim any member, so RLS for
coach/mediator/match is exactly as strong as those credentials.

## Gaps fixed in this PR

1. **match/content default privileges** — new functions there were
   PUBLIC-executable; three existing ones were. Defaults locked down,
   executes revoked. `service_role` given `match` usage so
   `match.record_verification` (granted to it) is actually callable.
2. **service_role over-grant** — ALL (incl. truncate/references/trigger) on
   34 tables via default privileges → CRUD, existing and future.
3. **Dead grants** — privileges with no policy behind them trimmed to policy
   commands (match push_tokens, mediator space_members u/d, match
   cities/verifications/suggestions/reports).
4. **Invites unscoped** — mediator policy `using (true)` exposed every invite
   token hash; scoped to the acting member's spaces. Hash lookup for
   preview/accept already goes through definer functions.
5. **Author/consent forgery** — restrictive insert policies pin topic-message
   and match-message authorship, compare consent, and family-link requester
   to the acting member (null author = mediator/guide line still allowed).
6. **Subscription transaction id** — partner could read
   `store_transaction_id`; column grant now excludes it.

## pgTAP coverage

Before: 14 files, 208 assertions, but 15/45 tables never mentioned,
`match_service` and `service_role` never assumed live, RLS sweep excluded
`match`/`content`, leak scan excluded match/content and ran only as
partner/mediator. `14_rls_role_audit.test.sql` adds 70 assertions: six-schema
RLS sweep, deny-all table pin, service_role/default-privilege pins, live
match_service (profiles/verifications/messages/family links/blocks/reports),
authenticated realtime + third-party match reads, other-space isolation,
anon with forged sub, coach against every shared table, mediator/match
forgery refusals, and the canary leak scan (now incl. lesson_progress,
safety_notes, app_state) run as partner, coach, mediator and match.

pgTAP cannot run on the dev VM (no Docker); it runs in the CI database job
(`supabase db start` + `supabase test db`).

## Accepted risks / follow-ups (not fixed here)

1. **service_role / owner bypass.** Supabase `service_role` has BYPASSRLS
   (platform state — verify `rolbypassrls` live) and definer functions/view
   run as owner, so one leaked service key reads private+shared+ops. Mitigated
   by CRUD-only grants and server-only key handling. Do **not** blanket-FORCE
   RLS: it breaks definer functions whose owner has no policy. If forcing is
   wanted, first move definer/view ownership to a dedicated NOLOGIN BYPASSRLS
   owner role and test.
2. **coach_service doubles as jobs+matchmaking role.** Via definer functions
   it runs weekly matchmaking, reads due-lists with push tokens from
   shared/match, and holds `match` schema usage — contradicting "no role
   holds both". Fix needs a `jobs_service` role plus DB login provisioning
   and a `JOBS_DB_URL` config change; do before Us/Match open (Phase 2/3).
3. **FOR ALL policies broader than grants.** Private/shared/match policies
   are mostly FOR ALL; today's grants stop the app deleting shared rows etc.
   One future `grant update` arms the policy. Split per command when touching
   these tables; authorship/consent inserts are now pinned regardless.
4. **Consent columns client-writable — fixed in issue #6.** The consent
   ledger (`core.consent_ledger`, append-only, owner-read, service roles have
   no direct access) supersedes `profiles.consent_at/consent_version`:
   existing values were seeded into the ledger, the columns were removed
   from the authenticated grant, and onboarding records through the server.
   The columns remain as the seed source until a later migration drops them.
5. **Status-blind reads.** Closed-space shared rows and post-block match
   messages remain readable by their members (history access; agreements
   explicitly intended). Revisit if product decides otherwise.
6. **Column exposure notes.** match_service reads full DOB + under_review of
   suggested members (age computation needs DOB server-side; never sent to
   clients). `suggested_to_me` returning false can hint at a block.
   `core.claim_push_token` treats token possession as proof.
7. **Cross-service idempotency.** Any service role can finish/release
   another's idempotency key if it knows the hash (hashes are unguessable;
   accepted).

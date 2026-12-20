# SOVA × Surrender — Feature Parity and Combined Super-App Blueprint

**Date:** 20 December 2026 · **Read-only analysis** — nothing was changed in either repository.
**Sources:** `sova-inventory.md` and `surrender-inventory.md` in this folder, from README/docs, directory trees, commits and PRs.
**Caveats:** GitHub rate-limited (HTTP 429) both initial deep crawls. A verification pass on 20 Dec 2026 (~13:50 IST, see Appendix A) confirmed/corrected the main unknowns; both repos were actively merging that day, so PR states are as of that check. Remaining unknowns are listed in Appendix A.

---

## 1. Verdict in one paragraph

These are the same product built twice with opposite centres of gravity. **Surrender is Me-first and complete where it counts for a solo user** — onboarding, expectations, Today, check-ins, a streamed coach with visible memory, ten principles, a large Learn layer (36 stories, drills, checkup/untangle/insight engines), settings with export/deletion/app lock, billing code, a waitlist/founder web app, and privacy enforced by database architecture (four schemas, RLS everywhere, pgTAP leak tests, a `coach_service` role that physically cannot read partner-shared data). **SOVA is couple-first and safety-hardened** — two-way pairing with expiring codes, hardened phone OTP, crisis detection with Indian helplines, a default-off consent model, AI token/spend caps with circuit breaker and metrics, life-stage content, and a draft stack adding coach memory, privacy/reporting, DOB gating, India fit, Match pool and paywall. Neither is a superset of the other. The fastest credible super app is **Surrender as the surviving shell and privacy/data foundation, rebranded as SOVA, with SOVA's couple engine, auth hardening, crisis safety and AI controls ported in as modules** — SOVA's draft PRs treated as reference implementations/specs to port, not branches to merge wholesale.

---

## 2. Feature parity matrix

Status key: ● real on main · ◐ partial/preview/draft PR · ○ docs/planned only · — absent/not evident · ? unverified

| Area | Feature | SOVA | Surrender | Keep / combine |
|---|---|---|---|---|
| Identity | Phone OTP login (India) | ● hardened (caps, lockout, HMAC codes) | ● Supabase auth + dev login | Surrender auth shell + SOVA hardening rules |
| Identity | DOB / age gate | ◐ PR #7 (age locked, gender once) | ● under-18 refusal at onboarding | Both: 18+ app, 21+ Match, locked DOB |
| Identity | App lock | ◐ PR #5 (fake on main) | ● main | Surrender |
| Identity | Data export / account deletion | ◐ PR #5 / docs | ● main (server functions) | Surrender, verify completeness |
| Me | Onboarding + stage selection | ◐ docs + PR #3 content | ● 4 screens, privacy promise | Surrender flow + SOVA life chapters |
| Me | Expectations profile/worksheet | ○ 7-area worksheet (docs) | ● scenario quiz + web quiz, shareable result | Surrender; add SOVA 7 areas as taxonomy |
| Me | Daily check-in | ◐ docs; crisis detection ● | ● main, private logic | Surrender UI + SOVA crisis layer |
| Me | Today home / rituals / streaks | ○ heatmaps, breathing (docs) | ● Today; rituals/streaks ◐ preview | Surrender, finish preview items selectively |
| Me | Reflections / monthly review | ○ | ● main | Surrender |
| Me | Cycle logging + empathy cues | ● consent model (default-off) | ◐ cycle care preview | SOVA consent model is the spec |
| Learn | Principles/curriculum | ◐ life-stage content ● PR #3 | ● ten principles | Merge: principles = spine, life chapters = tracks |
| Learn | Stories, drills, checkup/untangle/insight | — | ● 36 stories, 6 tracks, voice drills | Surrender — SOVA has no equivalent |
| Learn | Growth plans/guides/lessons | ○ docs library | ● main | Surrender |
| Coach | AI coach chat | ● Gemini, endpoints on main | ● Claude, streamed, packages/ai | One provider behind an AI gateway; decide by eval |
| Coach | Coach memory (view/delete) | ◐ PR #4; docs promise | ● visible memory in settings | Surrender UX + SOVA consent rules |
| Coach | Hinglish / Hindi | ● coach + crisis detector | ● i18n EN+Hinglish, voice input | Both; unify language handling |
| Coach | Crisis safety + helplines | ● Tele-MANAS 14416/112/181, skips model | ● safety check + fixed responses + eval | SOVA specifics + Surrender eval harness |
| Coach | AI cost controls | ● token/spend caps, circuit breaker, /metrics | ? billing exists; caps unclear | SOVA — port wholesale |
| Coach | AI evaluation set | — | ● 15 scenarios ×2 + 40 safety msgs | Surrender — gate every prompt/model change |
| Us | Partner pairing/invites | ● two-way, 10-char, 48h expiry | ● invite in app + browser | SOVA protocol + Surrender web invite landing |
| Us | Couple chat | ○ docs; reporting ◐ PR #6 | ◐ preview sample-data | Neither real: build once, with SOVA reporting |
| Us | Mediator | ◐ crisis-stop ●, mediator ○ | ○ DB role + framework docs | Build once on SOVA crisis rules |
| Us | Shared agreements | ○ docs | ● main + tests | Surrender |
| Us | Cooling-off buffer | ○ 20-min (docs) | ◐ preview step + rules engine tested | Surrender rules + SOVA 20-min spec |
| Us | Daily questions / play / sparks | ○ docs | ◐ preview | Pick one set; preview ≠ implemented |
| Us | Family visit balance (Maika/Sasural) | ◐ PR #8 Family Time Balance | ◐ "visits left" preview | One ledger; India-specific differentiator |
| Us | Partner-coach consent | ● opt-in, derived cues only | ? unverified | SOVA model, enforced by Surrender RLS roles |
| Match | Gating (single, 21+, hidden if paired) | ○ docs + PR #7 DOB | ● feature flag + gate component | Combine both gates |
| Match | Pool, selection, scoring | ◐ PR #9 same-city, honest scores | ◐ screens + match function, depth ? | SOVA PR #9 design; verify Surrender depth |
| Match | Verification (selfie/liveness) | ◐ PR #5 | ◐ verification function | One verification service; no govt ID |
| Match | Photo reveal, guided chat, report/block | ○ docs | ? | SOVA spec; build after Us is real |
| Platform | Mobile app (Expo) | ● not an npm workspace | ● pnpm/Turbo workspace | Surrender tooling |
| Platform | Web app | ◐ Expo web only | ● Next.js waitlist, quiz, dashboard, admin | Surrender — SOVA has no acquisition surface |
| Platform | Push notifications | ◐ discreet notifications PR #6 | ● push reminders main | Surrender plumbing + SOVA discreet design |
| Platform | Voice input / voice notes | ◐ voice notes PR #5 | ● voice input everywhere | Surrender input; add voice notes later |
| Platform | i18n | ◐ Hinglish coach | ● EN+Hinglish with parity test | Surrender system |
| Safety | Privacy architecture | ◐ app-level consent checks | ● 4 schemas, RLS, pgTAP leak tests, role separation | **Surrender — strongest asset in either repo** |
| Safety | Reporting (chat/coach) | ◐ PR #6 | ? | SOVA PR #6 |
| Safety | Telemetry privacy | ? /metrics only | ● telemetry + privacy test, gitleaks | Surrender |
| Money | Billing / paywall | ◐ PR #10 store + web payments | ● billing client + edge function (depth ?) | Verify Surrender depth; SOVA free-limit design |
| Money | Couple plan (one sub unlocks both) | ○ docs/02 | ○ docs/02 | Same idea both sides — keep |
| Ops | CI / tests | ● Vitest+Jest+Playwright; CI was red ~3 wks | ● broad: 19 mobile + 6 web tests, pgTAP, AI eval, gitleaks | Surrender breadth; keep Playwright E2E |
| Ops | Admin / founder metrics | ○ /metrics endpoint | ● Gate 1 dashboard + TOTP, admin | Surrender |
| Brand | Name / design language | SOVA, Teal & Cream Sanctuary | "Surrender" working title; dark, visual, voice-first | Keep SOVA name; choose one design system |

**Parity summary:** true overlap is the concept, modes (Me/Us/Match), phone OTP, expectations, coach, agreements, couple plan and India-first framing. Almost everything else is complementary: Surrender owns Me/Learn/web/privacy-architecture/billing/tests; SOVA owns couple protocol/auth-hardening/crisis/AI-controls/consent specifics/Match design. The dangerous zone is features both *claim* but neither has real: couple chat, mediator, daily questions/play, Match depth, and (on SOVA main) export/app-lock/voice-notes/selfie.

---

## 3. Collective feature set (the union, deduplicated)

**Me (solo):** OTP onboarding with DOB/stage, expectations profile, Today, daily check-in (voice/text, Hinglish), composure/streak views, breathing resets, reflections, ten principles, life-chapter tracks incl. Rebuild, cycle logging with owner-controlled sharing, app lock, export/deletion.
**Learn:** 36 stories in six tracks with voice drills, growth plans/guides/lessons, checkup/untangle/insight engines, practise drills, content personalisation by stage.
**Coach:** streamed private coach (EN/Hinglish), visible/deletable memory, saved notes, second-opinion/calm-down/help-me-reply tools, crisis detection with fixed helpline responses, AI eval gating, token/spend caps + circuit breaker + metrics.
**Us (couple):** two-way pairing (expiring codes, web invite), couple chat with coach-insight cards and reporting, turn-taking mediator with crisis stop, cooling-off buffer, two-signature agreements, daily questions, sparks/play, family-visit balance ledger, cycle empathy cues (consent-gated), discreet notifications, partner-coach opt-in with derived cues only.
**Match (gated):** single + 21+ only, hidden when paired/married, values-first pool with same-city preference and honest scores, selfie liveness verification (no govt ID), mutual photo reveal, guided chats, report/block, optional family share link.
**Platform/commerce:** Expo iOS/Android/web, Next.js marketing/waitlist/quiz/dashboard/admin, push, i18n with parity tests, free/premium + couple plan, store + web payments, founder metrics, telemetry with privacy tests.

That union is a genuine super app — and far too much for one beta. See phased roadmap in §6.

---

## 4. Conflicts that must be decided, not merged

1. **Name/brand:** SOVA (finished brand) vs Surrender (working title). Recommendation: product = SOVA.
2. **Backend:** Supabase (Auth + RLS + Deno edge functions) vs custom API + Redis/MinIO/worker (Drizzle). Recommendation: Supabase/Postgres with schema/role separation as the privacy backbone; add a small dedicated service only for realtime/mediator/AI-gateway if edge functions pinch. Do not run both backends.
3. **AI provider:** Claude (Surrender, with evals) vs Gemini (SOVA, with cost controls; Surrender's local agent also uses Gemini). Recommendation: provider-agnostic AI gateway, one primary provider chosen by running Surrender's eval set against both, SOVA's caps/circuit-breaker in front either way.
4. **Auth:** Supabase phone OTP vs custom hardened OTP. Keep Supabase, port SOVA's rules (caps, lockout, hashed codes, terms, boot checks) into edge functions/config.
5. **Tooling:** pnpm + Turborepo (Surrender) vs npm workspaces + Yarn declaration drift (SOVA). Standardise on pnpm/Turbo; mobile as a real workspace.
6. **Design system:** dark/visual/voice-first (Surrender) vs Teal & Cream Sanctuary (SOVA). Pick one token set; port screens, don't blend.
7. **Age gates:** 18+ app (Surrender) vs 21+ Match (SOVA). Both, layered.
8. **Fake/preview surface:** Surrender `src/preview/` sample-data UI and SOVA's stub export/lock/voice/selfie must be explicitly killed or finished — never shipped as if real.

---

## 5. Combined super-app blueprint

**Surviving codebase:** `surrender-app`, renamed/rebranded to SOVA. Rationale: complete Me + Learn, web acquisition + founder dashboard, billing code, i18n, broadest tests, and privacy-by-architecture are the expensive-to-rebuild assets; SOVA's best assets (pairing protocol, auth rules, crisis layer, AI controls, consent flags, Match/paywall designs) are portable modules/specs. Freeze `sova` as reference once ported; do not merge its draft stack wholesale.
*Alternative considered:* SOVA as base + port Surrender assets. Viable if custom-backend control/realtime is a hard requirement, but it means rebuilding Me/Learn/web/RLS/tests and carrying more ops (Redis/MinIO/worker) as a solo founder. Not recommended.

**Navigation:** Today · Me · Us · Coach · Learn, with Match appearing only when eligible (single, 21+, flag on). Coach is a layer across modes, not a silo.

**Data domains (Postgres schemas, RLS on every table, pgTAP leak tests per table):**
- `identity` — member, DOB/age, stage, plan, terms, devices
- `private_me` — check-ins, expectations, reflections, cycle logs (owner-only)
- `shared_us` — pairing, agreements, couple chat, daily questions, family ledger (both partners, consent-scoped)
- `coach` — conversations, memory notes, usage counters; `coach_service` role cannot read `shared_us` raw data, only derived cues when partner opt-in is on
- `match` — profile, pool, introductions, verification, reports/blocks (isolated; invisible to paired members at DB level, not just UI)
- `content` — principles, stories, lessons, life chapters
- `commerce` — subscriptions, entitlements, couple-plan linkage
- Consent ledger as first-class table: every share (cycle cue, partner-coach, family link, photo reveal) is an explicit, revocable, timestamped grant.

**Services:** Supabase Auth + Postgres + Storage; edge functions per domain (`me`, `us`, `match`, `billing`, `account`, `jobs`, `verification`) as in Surrender; an AI gateway module (provider abstraction, crisis pre-check that skips the model, token/spend caps, circuit breaker, no-prompt logging, metrics) ported from SOVA; realtime for couple chat/mediator via Supabase Realtime first, dedicated service only if proven necessary.

**Safety spine (non-negotiable, from both):** crisis detector (EN/Hinglish/Hindi) with fixed Tele-MANAS 14416 / 112 / Women Helpline 181 responses; mediator crisis-stop; discreet notifications; reporting everywhere user content exists; default-off sharing; derived cues to AI, never raw cycle/health data; AI eval gate in CI; gitleaks + telemetry-privacy tests.

---

## 6. Phased roadmap

- **Phase 0 — Verify and freeze (days):** finish the rate-limited verification pass; decide name, provider, design system; freeze `sova`; write the kill list (preview UI, stubs, duplicate docs).
- **Phase 1 — Foundation:** Surrender shell rebranded SOVA; port SOVA auth-hardening rules, two-way pairing protocol, consent ledger + partner-coach/cycle consent, crisis layer, AI gateway with caps; RLS/pgTAP coverage for every new table.
- **Phase 2 — Me + Learn + Coach beta:** ship the already-complete solo product with coach memory and eval gating; waitlist → closed beta via existing web app; billing/couple-plan entitlements wired but Match and Us chat still off.
- **Phase 3 — Us for real:** couple chat (realtime, reporting, discreet notifications), agreements (already real), cooling-off, daily questions, mediator, family-visit ledger. This is the biggest build; everything before it de-risks it.
- **Phase 4 — Match, gated:** DOB/21+ enforcement, verification, pool/scoring from SOVA PR #9, photo reveal, guided chat, report/block; open only behind flag with safety review.
- **Phase 5 — Monetise and launch:** paywall/free limits (SOVA PR #10 design on Surrender billing), store compliance, founder dashboard gates, public launch.

**Biggest risks:** scope (five products in one), Match safety/regulatory exposure, health/cycle data sensitivity, crisis-response liability, AI cost at scale, and shipping preview/fake features as real. The phase order above is specifically designed so revenue-relevant solo value ships before the riskiest couple/dating surface.

---

## Appendix A — Verification pass (20 December 2026, ~13:50 IST)

Read-only; sequential GitHub read calls; no 429 encountered this pass. Where this appendix conflicts with the matrix above, this appendix supersedes it.

### Confirmed

**Surrender**
- Activity/maturity: very active 19–20 Dec; PRs #40–#47 merged (push notifications, live Us updates, closed-space history, Us polish, mediator languages, coach de-duplication, coach history with delete, smaller gaps incl. under-18 exit). **0 open PRs, 0 open issues** at check time. Latest commit `4560531` (20 Dec 08:11 UTC).
- Packages: `packages/{ai,server,shared,ui}` confirmed. `@surrender/ai` depends on `@anthropic-ai/sdk` (Claude boundary real); `@surrender/server` on ai/shared/`jose`/`postgres`; `@surrender/shared` exports `.`, `./engine`, `./content`; `@surrender/ui` dependency-free tokens.
- Privacy architecture: 15 migrations, 14 pgTAP test files (`00_schemas` … `13_push_tokens`, incl. `04_privacy_wall.test.sql` 13 KB). Four schemas confirmed by name: **`core`, `private`, `shared`, `ops`** (`20261115000000_base_schemas.sql`), default privileges revoked, RLS enabled per table. `20261117000000_privacy_wall.sql` creates **`coach_service`** (core+private only, `revoke all on schema shared`) and **`mediator_service`** (core+shared only, no private table access; one fixed-category safety-note function crosses the wall). Claim stands — and is stronger than stated: mediator is a real separated service, `shared.topic_messages.body` is an encrypted envelope.
- Edge functions are thin wrappers over `@surrender/server`: `billing` = RevenueCat webhook writing subscriptions via narrow DB functions (real billing, not a stub); `us` connects as `mediator_service` only and is lint-blocked from importing private code; `match` handler covers verification, weekly suggestions, guided conversations, family sharing, report/block, gated by `MATCH_ENABLED`, connecting as `match_service`; `verification` = ID-provider callback recording verified/failed, never the document.
- Us is substantially real, not preview-only: `apps/mobile/src/app/us/` has 20+ routes (chat 18.7 KB, question, play, circles, cycle, weekly, rhythm, room, voice, vault, agreements…) alongside the separate `src/preview/` sample-data layer. Match app surface is thinner: 3 screens (`[id]`, `membership`, `profile`).

**SOVA**
- PR states as of 20 Dec 13:52 IST: **#1, #2, #3, #6, #7, #8 merged**; #9 Match pool open and ready (retargeted to `main`); #4 coach memory, #5 real-or-removed, #10 paywall open drafts (#10 stacked on #9). The earlier six-PR stack has largely landed.
- API: 17 modules (`agreements, auth, billing, chapter, chat, checkins, coach, cycle, expectations, match, media, mediation, notifications, partner, profile, reports, rituals`). Framework confirmed **Fastify 5** with websocket, rate-limit, helmet, swagger; BullMQ + ioredis worker; `@google/genai`; `expo-server-sdk` push; S3/MinIO; Drizzle + `pg`; `jose`.
- DB schema: single `apps/api/src/db/schema.ts` (25.6 KB), **33 tables** incl. users, otpChallenges, refreshTokens, partnerships, partnerRequests, expectationsProfiles, checkins, cycleLogs, inlawCovenants/LedgerEntries, chatMessages, mediationSessions/Turns, fairPlayChores, dailyQuestionAnswers, desireVotes, coachConversations/Messages/Memory, aiCacheEntries, matchActions/Messages, familyShareLinks, user/contentReports, devicePushTokens, billingEvents. Notably no dedicated agreements or match-profile table by those names.
- Mobile screens exist for every mode: tabs (me/us/coach/match/profile), `me/{breathing,checkin,expectations,rebuild}`, `us/{agreements,chat,cycle,mediation,rituals}`, `coach/{chat,lifespan,memory}`, `match/{chat,verify-face}` — real route surface, smaller than Surrender's Us (5 vs 20+ routes).
- Tests: 10 API test files (large integration suites: api 35 KB, pairing-login 17 KB, safety-privacy 15 KB, ai-budget, life-chapter, privacy-reporting, profile-integrity, india-fit, match-pool, safety-detector), 6 mobile test files, 1 Playwright spec + config.

### Corrections to the matrix / body

1. **Surrender mediator: ○ → ●.** Mediator service, DB role, encrypted topic messages and per-partner language replies (PR #44) are on main. SOVA mediator remains module+schema+screens with crisis-stop; both now have mediator substance — combine Surrender's service separation with SOVA's crisis rules.
2. **Surrender couple chat / daily question / play / circles: ◐ preview → ●/◐ main screens + `us` backend** (realtime transport still unverified). The "neither has couple chat real" line in §2 is superseded: Surrender is ahead here; SOVA has chat module/schema/screen too.
3. **Surrender Match depth: greater than stated** (weekly suggestions, guided conversations, family sharing, report/block in handler), but **verification is a dev placeholder** (`devVerification`, "replaced by the licensed ID provider's adapter once that agreement exists") and is ID-provider-based — conflicting with SOVA's no-government-ID selfie approach. Decision needed (§4).
4. **Surrender billing: ● confirmed real** (RevenueCat webhook), not merely "code present".
5. **Surrender partner consent:** no cycle-sharing or partner-coach opt-in found; `profile_consent` migration only records `consent_at`/`consent_version`, and docs/06 covers family-share consent, leave-space, mediator-stop, DPDP. The wall is architectural (coach cannot read `shared`), so SOVA's explicit opt-in/derived-cue consent model is still a genuine port, not a duplicate.
6. **SOVA DOB gate, discreet notifications/reporting, India fit/Family Time Balance: ◐ → ● merged** (PRs #7, #6, #8). PR #9 is ready, not draft. Remaining SOVA drafts: #4, #5, #10 only.
7. **SOVA stub status:** PR #5 still open draft at check time, so export/app-lock/voice-notes/selfie fixes are not on main; profile screen shows biometric-lock and delete-account UI. Code search returned no stub/placeholder hits (private-repo search is unreliable), so per-feature stub mechanics remain unverified.
8. **Schema naming:** Surrender's four schemas are `core/private/shared/ops`, not the blueprint's proposed domain names — adopt/extend the existing names rather than rename.

### Still unverified

- Surrender: realtime transport for couple chat; Match pool/scoring depth inside `@surrender/server`; packages' internal completeness beyond package.json; whether RLS is literally on *every* table (sampled migrations + pgTAP file list strongly suggest yes); production env readiness (dev fallbacks).
- SOVA: per-module implementation depth behind the 17 module names; agreements persistence (no agreements table); match-pool test file exists on main while PR #9 is open (partial landing?); stub mechanics for PR #5 features; docs 00–13 in full.
- Both: end-to-end working status (no builds/tests were run — read-only pass), store/payment production configuration, legal/helpline verification.

### Recommendation

**Stands, and is strengthened.** Verification upgraded Surrender (real Us/mediator/chat surface, RevenueCat billing, confirmed RLS/role wall, 0 open PRs/issues, active merging) more than it upgraded SOVA (PRs #6–#8 merged and a real 17-module/33-table backend, but still no Learn/web surface and PRs #4/#5/#10 outstanding). Surviving codebase = `surrender-app` rebranded SOVA; port SOVA's pairing protocol, auth hardening, crisis specifics, AI caps, consent opt-ins and Match/paywall designs. The one new decision verification surfaces is verification strategy: licensed ID provider (Surrender) vs selfie liveness with no govt ID (SOVA).

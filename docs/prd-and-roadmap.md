# SOVA — Product Requirements Document and Implementation Roadmap

**Date:** 20 December 2026
**Status:** Decisions final (Q1–Q8, see §2); implementation **not yet authorised**. Implementation repo is `mjangid7/sova-x-surrender` (created by Mukund 20 Dec 2026, public as of check — see §6.1); `mjangid7/sova` and `mjangid7/surrender-app` are read-only reference and must not be touched.
**Sources:** `decisions.md` (authoritative), `parity-and-super-app-blueprint.md` including Appendix A verification pass (20 Dec 2026, ~13:50 IST), `sova-inventory.md`, `surrender-inventory.md`. No repository was accessed for this document; PR states are as of the Appendix A check and must be re-verified before implementation begins.
**Convention:** Items tagged **[DECIDED Qn]** are settled. Items tagged **[PROPOSED]** are recommendations in this PRD that Mukund has not yet approved. Untagged functional requirements follow directly from decided items or verified existing behaviour.

---

## 1. Product summary

### 1.1 What SOVA is

SOVA is a calm, privacy-first relationship super-app for Indian adults. One account carries a person through every relationship stage:

- **Me** — solo self-work: onboarding, expectations profile, Today home, daily check-ins, reflections, cycle logging.
- **Learn** — a curriculum: ten principles, 36 illustrated stories in six tracks (talk, money, family, home, intimacy, trust) with voice drills, growth plans, guides, checkup/untangle/insight engines, life-chapter tracks including Rebuild.
- **Coach** — a private AI relationship coach (English + Hinglish, voice input), streamed replies, visible and deletable memory, crisis detection with fixed Indian helpline responses.
- **Us** — a couple space: two-way pairing, couple chat, turn-taking mediator, two-signature agreements, cooling-off buffer, daily questions/play, family-visit balance (Maika/Sasural), consent-gated empathy cues.
- **Match** — values-first introductions for singles, gated to 21+, hidden when paired/married, with layered verification, mutual photo reveal, guided chats, optional family share, report/block.

Navigation **[PROPOSED, from blueprint]**: Today · Me · Us · Coach · Learn, with Match appearing only when the member is eligible (single, 21+, feature flag on). Coach is a layer across modes, not a silo.

SOVA is explicitly **not** a noisy feed, a clinical checklist, or endless swiping. The brand voice is plain, everyday human language; the visual identity is Teal & Cream Sanctuary **[DECIDED Q2]**.

### 1.2 How SOVA is built (one paragraph)

The surviving codebase is `surrender-app` (pnpm + Turborepo, Expo mobile, Next.js web, Supabase Postgres/Auth/Deno edge functions), rebranded as SOVA **[DECIDED Q1]**, seeded into the implementation repo `mjangid7/sova-x-surrender`. SOVA-the-repo's best modules — two-way pairing protocol, OTP hardening rules, crisis layer, AI cost controls, explicit consent model, Match/paywall designs — are ported in as modules/specs; its draft PRs are reference implementations, not branches to merge wholesale. Both `sova` and `surrender-app` remain untouched reference sources; `sova` is frozen as reference once extraction is complete **[DECIDED Q1, Q8]**.

### 1.3 Target users

- **Primary:** Indian adults (18+) who want a daily relationship practice — single, dating, paired, married, or rebuilding after a breakup. Phone-OTP login with Indian numbers; English + Hinglish first.
- **Life stages** (content and UX adapt by stage): single (pre-relationship self-work; Match at 21+), dating/engaged, newly married, established couple, parents, long-distance, separated/divorced (Rebuild track). SOVA's life-chapter content (merged PR #3 in `sova`) and Surrender's stage selection both feed this.
- **Family context is first-class:** Maika/Sasural visit balance, family share links in Match, expectations areas covering family, money, chores, children, career, big decisions, emotional needs.
- **Explicitly excluded:** under-18s (refused at onboarding, verified in Surrender); under-21s from Match **[DECIDED Q4/Q5 phasing assumes layered gates]**.

### 1.4 Product principles (non-negotiable)

1. **Privacy wall by architecture, not by policy.** Four Postgres schemas (`core`, `private`, `shared`, `ops`), row-level security on every table, pgTAP leak tests, and service roles that physically cannot read across the wall (`coach_service` cannot read `shared`; `mediator_service` cannot read `private` tables). Verified in source, Appendix A.
2. **Default-off consent.** Private Me data is never partner-visible by default. Every share is an explicit, revocable, timestamped opt-in recorded in a first-class consent ledger **[DECIDED Q6]**.
3. **Safety first.** Crisis detection (English/Hinglish/Hindi) skips the AI model entirely and returns fixed helpline responses: Tele-MANAS 14416, emergency 112, Women Helpline 181. Mediator has a crisis stop. Reporting exists everywhere user content exists. Discreet notifications by default for sensitive surfaces.
4. **Nothing fake ships.** No sample-data UI, stub features, scripted-coach fallbacks, or dev logins in any production build. Kill or finish, never ship as if real **[DECIDED Q8]**.
5. **Derived cues, never raw sensitive data, to AI.** Partner context reaches a coach only with partner opt-in, and then as a derived cue, not raw cycle phase/day or raw shared content.
6. **One provider behind a gateway; quality gated by evals.** No prompt or model change ships without passing the AI evaluation set **[DECIDED Q3]**.
7. **Solo value before couple/dating risk.** Phasing ships Me + Learn + Coach first, Us next, Match last **[DECIDED Q5]**.

### 1.5 Success definition (summary; metrics in §8.3)

A member can, alone on day one, understand their expectations, check in daily, learn something concrete, and talk to a coach that remembers what they chose to share — with a privacy guarantee enforced by the database, not promised in a policy. Couples later get a shared space that never leaks private data. Singles later get introductions that are values-first and verified in layers. Revenue follows retained value: free beta, paywall when Us opens **[DECIDED Q7]**.

---

## 2. Decisions summary (Q1–Q8, all decided 20 December 2026)

| # | Question | Decision | Consequence for this PRD |
|---|---|---|---|
| Q1 | Surviving codebase / backend | `surrender-app` is the base, rebranded SOVA. Port SOVA pairing/auth-hardening/crisis/AI-caps/consent/Match-paywall designs in; freeze `sova` as reference once ported. | Supabase + Expo + Next.js + pnpm/Turbo is the stack (§6), implemented in `sova-x-surrender` seeded from surrender-app. No Fastify/Redis/MinIO carry-over. |
| Q2 | Name, brand, design system | SOVA brand and voice; Surrender design system reskinned into Teal & Cream tokens. Keep component kit, layout, voice-first patterns; no full redesign before launch. | Phase 0 includes token reskin + copy/naming sweep (§4.1). |
| Q3 | AI provider | One AI gateway; primary provider (Claude vs Gemini) chosen by eval. Gateway owns crisis pre-check, consent-scoped context, token/spend caps, timeouts, no-prompt logging. Loser stays as fallback behind same interface. | §5.4 gateway spec + eval plan. Dual-provider local agent is killed (Q8). |
| Q4 | Match verification | Layered: selfie liveness + locked DOB + phone verification required for all Match users; optional ID-verified badge via licensed provider holding documents (SOVA never stores government ID images). Match flag-gated until built and safety-reviewed. | §5.7. Resolves Surrender placeholder vs SOVA no-govt-ID conflict. |
| Q5 | Launch scope / phasing | Me + Learn + Coach beta first, Us next, Match last. Us opens after pairing/consent/discreet notifications/reporting ported and leak-tested; Match opens only when layered verification, report/block ops, pool quality ready. | §4 phases and gates. |
| Q6 | Consent defaults | Default-off, explicit opt-in per share. Each share (check-ins, cycle, coach context, family profile, photo reveal) is its own revocable toggle in a first-class consent ledger; just-in-time prompts; default state always off. | §5.5, §7.1. Surrender currently records only `consent_at`/`consent_version`; ledger is a genuine port. |
| Q7 | Monetisation | Free beta; entitlements built now; paywall at Us. Free limits designed during beta (check-in, Learn, capped coach messages); SOVA Plus + one couple plan when Us opens; Match premium with Match phase. | §5.8. RevenueCat webhook already real; SOVA PR #10 is the paywall design reference. |
| Q8 | Kill list | Aggressive, executed as first implementation step. Preview/sample-data UI, stub/fake features, dev-mode fallbacks (scripted coach, in-memory stores, dev login), dual-provider local agent, Surrender naming remnants, stale duplicate docs: deleted or hard-flagged off with owner/date. Nothing fake ships as real. `sova` frozen after extraction. | §4.1 Phase 0 scope; §9 sequencing starts here. |

**Standing constraint:** implementation is not authorised by these decisions. `sova` and `surrender-app` stay read-only reference permanently; work begins in `sova-x-surrender` only when Mukund explicitly authorises it (checklist §9.1, including repo visibility).

---

## 3. Scope overview

### 3.1 In scope (eventually, across phases)

Me, Learn, Coach, Us, Match as in §1.1; identity/auth with hardened OTP and layered age gates; consent ledger; AI gateway with eval-gated provider; commerce/entitlements (RevenueCat, free limits, SOVA Plus, couple plan, Match premium); Next.js web (waitlist, expectations quiz, invite landing, founder dashboard, admin, legal pages); i18n English + Hinglish with key-parity tests; push notifications with discreet design; safety/moderation operations; telemetry with privacy tests.

### 3.2 Out of scope

See §10 Non-goals. In short: no feed/swipe dating, no clinical/therapy claims, no government-ID storage, no second backend, no full design rebuild, no Match before its safety gate, no fake/preview features in production.

### 3.3 Existing assets this PRD builds on (verified, Appendix A)

- **Surrender (base):** PRs #40–#47 merged (push, live Us updates, mediator languages, coach history/delete, under-18 exit); 0 open PRs/issues at check. Packages `@surrender/ai` (Anthropic SDK boundary), `@surrender/server` (jose/postgres), `@surrender/shared` (engine/content exports, i18n), `@surrender/ui` (tokens). 15 migrations, 14 pgTAP test files, schemas `core/private/shared/ops`, RLS per table, `coach_service` revoked from `shared`, `mediator_service` barred from `private` with one fixed-category safety-note function crossing the wall. `shared.topic_messages.body` is an encrypted envelope. Billing edge function is a real RevenueCat webhook. `us` function connects only as `mediator_service`, lint-blocked from private code. `match` handler covers verification placeholder, weekly suggestions, guided conversations, family sharing, report/block, gated by `MATCH_ENABLED`, connecting as `match_service`. Us mobile surface: 20+ routes (chat, question, play, circles, cycle, weekly, rhythm, room, voice, vault, agreements…) plus a separate `src/preview/` sample-data layer. Me/Learn: onboarding with under-18 refusal, expectations quiz (+ web quiz with shareable result), Today, daily check-in, reflections, streamed coach with visible memory, ten principles, 36 stories/6 tracks/voice drills, checkup/untangle/insight engines, settings with export/deletion/app lock. Web: waitlist, quiz, invite landing, Gate 1 founder dashboard with TOTP, admin, legal pages. Tests: 19 mobile + 6 web test files, pgTAP, AI eval set (15 scenarios ×2 + 40 safety messages), gitleaks, telemetry-privacy test.
- **SOVA (reference/port source):** PRs #1, #2, #3, #6, #7, #8 merged; #9 Match pool open-ready against `main`; #4 coach memory, #5 real-or-removed, #10 paywall open drafts (#10 stacked on #9) at check time. Fastify 5 API, 17 modules, 33-table Drizzle schema, screens for all modes, 10 API integration test files + 6 mobile + Playwright. Port-worthy specifics: hardened OTP (caps, lockout, HMAC codes, terms, boot checks, PR #2), two-way pairing (10-char codes, 48h expiry, uniform errors, PR #2), crisis detector + helplines skipping the model (PR #1), default-off consent with derived cues (PR #1), AI token/spend caps + circuit breaker + metrics (PR #2), life-stage content incl. Rebuild (PR #3), reporting + discreet notifications (PR #6), DOB lock (PR #7), India fit / Family Time Balance (PR #8), Match pool same-city honest scores (PR #9), paywall/free limits (PR #10).

---

## 4. Scope by phase

Phase order is **[DECIDED Q5]** with Phase 0 foundation first **[DECIDED Q8 kill list as first step]**. No calendar dates are committed in this PRD; sequencing and dependencies are in §9. Estimates require Mukund's capacity input.

### 4.1 Phase 0 — Foundation: kill list, rebrand, ports that everything depends on

**Goal:** One codebase, honestly named, with no fake surface, and the safety/consent/AI foundations in place before any user-facing beta.

**In scope**
- Execute aggressive kill list **[DECIDED Q8]**: audit `apps/mobile/src/preview/` against now-real Us routes; delete or hard-flag-off (owner + date) every sample-data screen not promoted to real; remove dev login, scripted coach, in-memory stores from production paths (keep only behind explicit non-production guards that fail boot if misconfigured, following SOVA PR #2 boot-check pattern); kill dual-provider local Gemini agent; sweep "Surrender" naming remnants; consolidate docs to one source of truth (README must match code: pairing, Us status, Match status).
- Rebrand **[DECIDED Q2]**: product name SOVA everywhere user-facing; Surrender design tokens reskinned to Teal & Cream in `packages/ui`; copy pass to SOVA plain-language voice; app metadata, web landing, legal pages renamed.
- Consent ledger **[DECIDED Q6]**: schema + RLS + pgTAP + server API + settings UI skeleton (toggles exist, default off), even though most shares activate in Phase 2.
- AI gateway skeleton **[DECIDED Q3]**: provider abstraction over existing `packages/ai` boundary; crisis pre-check in front; token/spend caps, timeouts, circuit breaker, no-prompt logging ported from SOVA PR #2; eval harness wired as CI gate.
- Auth hardening port: SOVA PR #2 rules into Supabase Auth config + edge functions (per-phone/per-device caps, resend cooldown, attempt counting, lockout, terms acceptance recording, India-only OTP default).
- DOB/age model: locked DOB, 18+ app gate enforced server-side, 21+ Match eligibility computed server-side (SOVA PR #7 pattern + Surrender under-18 refusal).
- Entitlements skeleton **[DECIDED Q7]**: plan/entitlement tables, RevenueCat webhook hardening, free-limit counters (especially coach messages), feature-flag framework for Us/Match/paywall.
- Production readiness audit: env configuration, secrets, gitleaks, telemetry privacy, deploy pipeline to staging/production (Supabase Mumbai region per existing deploy workflow), backup/restore check **[PROPOSED]**.

**Out of scope:** new user features; Us opening; Match opening; charging money; design rebuild.

**User journeys:** none new; existing Me/Learn/Coach journeys must keep working through rebrand.

**Acceptance criteria / launch gate (to enter Phase 1)**
- Kill-list audit document signed off: every preview/stub/dev-fallback item is deleted, promoted to real with tests, or hard-flagged off with owner/date. Production build contains no sample data, scripted coach, dev login, or in-memory store (verified by build inspection + automated check **[PROPOSED]**).
- No user-facing "Surrender" strings; Teal & Cream tokens applied; component kit unchanged structurally.
- Consent ledger: grant/revoke/list works; revocation effective immediately; pgTAP proves wrong-reader refusal for ledger and every new table.
- AI gateway: crisis messages skip the model in tests (EN/Hinglish/Hindi cases); caps and circuit breaker demonstrably trip in staging; eval set runs in CI and fails on must-flag safety misses.
- OTP hardening tests pass (caps, lockout, cooldown, uniform errors); under-18 refusal and DOB lock tested server-side.
- Full test suite green: pgTAP, mobile, web, AI eval, gitleaks, typecheck/lint.

**Risks:** preview/real overlap audit is larger than expected (Us routes vs `src/preview/`); rebrand touches store listings, domains, legal entity names; dev-fallback removal breaks local demo workflows — replace with seeded staging accounts **[PROPOSED]**.

### 4.2 Phase 1 — Me + Learn + Coach closed beta (free)

**Goal:** Prove solo value and retention with waitlist users, at controlled AI cost, before couple/dating risk. **[DECIDED Q5, Q7]**

**In scope**
- Onboarding: phone OTP (hardened), DOB + 18+ gate, stage selection, privacy promise, terms/consent recording, expectations quiz.
- Me: Today home, daily check-in (voice/text, Hinglish), reflections/monthly review, cycle logging (private by default; sharing toggles exist but partner features off), app lock, export, account deletion.
- Learn: ten principles, 36 stories/6 tracks/voice drills, growth plans/guides/lessons, checkup/untangle/insight, life-chapter tracks incl. Rebuild (port SOVA PR #3 content taxonomy **[PROPOSED merge: principles = spine, life chapters = tracks]**), stage-personalised feed.
- Coach: streamed chat via AI gateway, visible/deletable memory, saved notes, second-opinion/calm-down/help-me-reply tools only if real (not preview), crisis fixed responses, free-limit coach cap enforced kindly (clear limit messaging, no dark patterns).
- Web: waitlist → closed-beta invite flow, expectations quiz + shareable result, founder dashboard (activation/retention/coach-cost/safety metrics §8.3), legal pages (privacy, terms, grievance).
- Notifications: opt-in reminders, discreet wording; no sensitive content in push payloads.
- Support/safety ops: report coach reply, grievance channel, crisis-response audit log (no prompt content), incident runbook **[PROPOSED]**.

**Out of scope:** Us pairing/chat/mediator visible to users (may exist behind flag for internal testing); Match visible; paywall/charging; partner-visible anything.

**User journeys**
1. Waitlist → invite → OTP → DOB/stage → privacy promise → expectations quiz → Today with first check-in and first Learn story.
2. Daily loop: check-in (voice Hinglish) → coach reflection → Learn drill → streak/composure view.
3. Crisis path: check-in or coach message indicating self-harm/violence → model skipped → fixed helpline response (Tele-MANAS 14416 / 112 / 181) → optional save helpline card; event counted without prompt logging.
4. Memory control: view what coach remembers → delete a note → coach no longer uses it (verified by test).
5. Exit rights: export data file; delete account; both complete without support ticket.

**Acceptance criteria / launch gates**
- Closed beta cohort invited from waitlist in controlled batches **[PROPOSED batching]**; activation and D7 retention measurable in founder dashboard.
- AI eval gate green on the exact prompt/model/provider configuration shipped; provider choice recorded from eval results (§5.4) or explicitly deferred with Claude primary + Gemini fallback **[PROPOSED]**.
- Coach cost per active user measured and within free-beta budget cap; service-wide spend cap and circuit breaker tested under load simulation.
- Crisis path tested end-to-end in EN/Hinglish/Hindi; helpline numbers verified against official sources before beta (existing docs flag helplines/legal as unverified — must close this).
- Export/deletion/app-lock verified real (not SOVA-main stubs); DPDP-aligned privacy notice and grievance flow live (§8.2).
- No Us/Match surface reachable by beta users, including via deep link or API (server-side flag enforcement, pgTAP/API tests).

**Risks:** AI cost or latency makes free beta uneconomic; coach quality/safety regression on chosen provider; Hinglish crisis detection misses; waitlist conversion weak; store review issues if beta distributed via stores (consider TestFlight/closed tracks first **[PROPOSED]**).

### 4.3 Phase 2 — Us opens + paywall

**Goal:** Couples get a shared space that provably never leaks private data; first revenue via SOVA Plus + couple plan. **[DECIDED Q5, Q7]**

**In scope**
- Pairing port (SOVA PR #2 protocol): two-way request/accept/decline, 10-char codes, 48h expiry, code replaced on acceptance, uniform error for wrong/expired/already-paired, max wrong-code attempts; Surrender web invite landing retained.
- Consent-activated sharing **[DECIDED Q6]**: per-share toggles (check-in visibility, cycle empathy cues, partner-coach derived cues, family profile), just-in-time prompts, revoke anytime, ledger visible to owner.
- Us features (build on verified real Surrender surface): couple chat (realtime transport verified/finished), daily question, play/sparks (one set only), circles if real, agreements (two-signature), cooling-off buffer (Surrender rules engine + SOVA 20-minute spec), mediator (Surrender service/role/encrypted topic messages + per-partner language replies + SOVA crisis-stop rules), family-visit balance ledger (SOVA PR #8 Family Time Balance + Surrender visits concept, one ledger), weekly/rhythm/room/vault routes only where real and tested.
- Safety: reporting in chat/mediator/coach (SOVA PR #6 design), discreet notifications (PR #6), block/unpair flows, leave-space semantics, mediator stop.
- Paywall **[DECIDED Q7]**: SOVA Plus (solo) and couple plan (one subscription unlocks both partners); free limits enforced (coach messages, Learn depth, Us features as designed from SOVA PR #10 reference); RevenueCat store purchases; web payments only if store-policy compliant **[PROPOSED decision point]**; restore purchases, grace periods, entitlement sync to both partners.
- Coach upgrade: partner-coach context only with partner opt-in, derived cues only; coach memory consent rules (SOVA PR #4 reference + Surrender visible-memory UX).

**Out of scope:** Match opening; voice notes unless finished real (SOVA PR #5 reference); family share links (Match phase); ID badge.

**User journeys**
1. Member invites partner (code/link) → partner OTP + onboarding → two-way accept → Us space created; both see consent defaults all off.
2. Partner opts in to cycle empathy cues → other partner sees cue only, never raw log; revoke → cue disappears immediately.
3. Argument → cooling-off buffer → mediator turn-taking in each partner's language → crisis language triggers stop + private helplines to each.
4. Couple plan purchase by one partner → both entitled; cancellation → both revert to free limits without data loss.
5. Unpair/block → shared space closed per leave-space rules; private Me data untouched; reports preserved for safety review under retention policy.

**Acceptance criteria / launch gates**
- Leak-test suite extended: pgTAP + API tests prove partner cannot read private schema, coach cannot read shared raw data, mediator cannot read private tables, revoked consent stops access immediately. This is the Phase 2 hard gate.
- Realtime chat transport verified under realistic load/latency; message encryption envelope behaviour documented and tested.
- Reporting flow staffed: moderation queue, response-time target, escalation path **[PROPOSED targets set by Mukund]**.
- Paywall: purchase/restore/cancel/refund paths tested in store sandboxes; entitlement correctness for couple plan (both partners, unpair, re-pair) tested; free-limit messaging honest.
- Discreet notifications verified: no sensitive content on lock screen by default.
- Beta metrics from Phase 1 meet pre-agreed thresholds before Us opens **[PROPOSED thresholds]**.

**Risks:** privacy leak (existential for brand); realtime scaling; mediator safety failures; couple-plan entitlement edge cases; store payment policy; support load from couple conflicts.

### 4.4 Phase 3 — Match opens (gated)

**Goal:** Values-first introductions for eligible singles with layered verification and staffed safety operations. **[DECIDED Q4, Q5]**

**In scope**
- Eligibility: single status, 21+ from locked DOB, phone verified, selfie liveness passed; hidden at DB/API level when paired/married/under-21, not UI only.
- Layered verification **[DECIDED Q4]**: live-camera selfie liveness for all; optional ID-verified badge via licensed provider (provider holds documents; SOVA stores only verified/failed + timestamp, following Surrender verification-function pattern); badge meaning explained plainly, no implied guarantee.
- Pool/selection/scoring: SOVA PR #9 design (same-city first, choose who you see, honest scores) reconciled with Surrender match handler (weekly suggestions, guided conversations); scoring depth inside `@surrender/server` verified before reliance (Appendix A unknown).
- Introductions: values-first profiles from expectations, mutual photo reveal (consent-ledger grant), guided chat with prompts, optional 48-hour family share link (consent-gated, revocable), report/block everywhere.
- Safety ops: report triage, block enforcement across pool/chat, fake-profile detection signals **[PROPOSED]**, verification failure handling, appeals **[PROPOSED]**.
- Match premium entitlements wired (charging may start Phase 4 **[PROPOSED]**).

**Out of scope:** swipe feed; public profiles; location tracking beyond city preference; government-ID upload to SOVA storage; opening Match to paired users under any framing.

**User journeys**
1. Single 21+ member enables Match → selfie liveness → values profile → weekly suggestions with honest compatibility reasons.
2. Mutual interest → photo reveal consent both sides → guided chat → optional family share link (48h, revocable).
3. Report/block → immediate separation, pool exclusion, moderation review.
4. Member pairs in Us → Match disappears server-side; Match data handled per retention/deletion policy.
5. Optional ID badge: provider flow → badge shown; failure leaves member unverified-badge but still selfie-verified, with clear wording.

**Acceptance criteria / launch gates**
- Safety review signed off **[DECIDED Q4 gate]**: verification, report/block ops, moderation staffing, escalation, law-enforcement/grievance process documented.
- Eligibility enforcement tested at API/DB level (paired, married, under-21, unverified cannot access pool/chat).
- Liveness provider evaluated for spoof resistance, bias, latency, cost, data retention; selfie data minimised and retention-bound **[PROPOSED criteria]**.
- Pool quality threshold: enough eligible members per launch city/cohort that suggestions are honest, not padded **[PROPOSED threshold; consider city-by-city opening]**.
- Legal review: dating-service obligations, DPDP, age verification, advertising claims for "verified".

**Risks:** fake profiles, harassment, safety incidents, regulatory exposure, pool cold-start, verification vendor lock-in/cost, reputational harm disproportionate to revenue.

### 4.5 Phase 4 — Monetise and scale

**Goal:** Sustainable revenue and growth without weakening safety/privacy gates. **[DECIDED Q7 Match premium here]**

**In scope**
- Match premium (suggestions depth, badge, guided-chat features) with honest free tier.
- Pricing experiments for Plus/couple plan; annual plans; win-back; referral **[PROPOSED]**.
- Scale: AI gateway cost optimisation (routing by task, caching where privacy-safe — never cross-member coach cache, per SOVA PR #1 lesson), realtime scaling or dedicated service only if proven necessary, content engine expansion, more languages **[PROPOSED Hindi full UI before other languages]**.
- Public launch: store listings, ASO, waitlist fully open, founder dashboard gates for growth spend.
- Platform hardening: SLOs, on-call, incident response, backup/restore drills, security review/pen test **[PROPOSED]**.

**Out of scope:** features that break principles §1.4 for growth (feeds, engagement bait, default-on sharing, selling data — never).

**Acceptance criteria / gates**
- Unit economics: AI + infra cost per paying user comfortably below revenue; free-tier cost bounded by caps.
- Safety metrics (§8.3) stable or improving as volume grows; moderation response times met.
- Retention and couple-plan conversion meet targets set after Phase 2 data **[PROPOSED]**.

**Risks:** AI cost inflation, provider dependency, moderation scale, churn after novelty, competitor response.

---

## 5. Functional requirements by domain

Requirement IDs are for traceability into PRs/tests. "Must" = launch-blocking for its phase.

### 5.1 Identity and auth

- **FR-ID-1** Phone OTP login, Indian numbers, India-only OTP by default; Supabase Auth shell with SOVA PR #2 hardening ported: per-phone and per-device daily caps, resend cooldown, atomic attempt counting, daily lockout after repeated wrong codes, hashed codes with purge, explicit terms acceptance recorded, logout not undone by re-sign-in, production boot check refusing dev defaults.
- **FR-ID-2** DOB captured at onboarding, locked thereafter (correction only via support process **[PROPOSED]**); 18+ enforced server-side with under-18 refusal and exit path (verified Surrender behaviour incl. PRs #40–#47 under-18 exit); 21+ Match eligibility derived server-side from locked DOB.
- **FR-ID-3** Relationship stage selection with life-chapter content mapping; stage changes allowed but not reactive-hopping **[PROPOSED: adopt SOVA 30-day chapter commitment only if beta data supports it]**.
- **FR-ID-4** App lock (biometric/PIN where platform supports; not on web), session management, device list/revoke **[PROPOSED]**.
- **FR-ID-5** Data export (complete, machine-readable + human-readable) and account deletion as first-class server functions; deletion semantics for shared Us data and Match data defined in §7.1. Surrender implementation is base; completeness verified against every schema.
- **FR-ID-6** No dev login, scripted identity, or bypass in production builds **[DECIDED Q8]**; staging test accounts are real accounts in a staging project.

### 5.2 Me

- **FR-ME-1** Today home: daily check-in prompt, Learn next step, coach entry, streak/composure views only where real.
- **FR-ME-2** Daily check-in: voice or text, English/Hinglish, private by default (`private` schema), crisis detection on submission (§5.4).
- **FR-ME-3** Expectations profile: scenario quiz (Surrender) with SOVA 7-area taxonomy (money, family, career, chores, children, big decisions, emotional needs) **[PROPOSED merge]**; shareable result only via explicit consent grant.
- **FR-ME-4** Reflections and monthly review; growth plans/guides/lessons progress.
- **FR-ME-5** Cycle logging: owner-only raw logs; empathy cues generated only for logs the owner shared; no fabricated cues; sharing default off **[DECIDED Q6]**.
- **FR-ME-6** Settings: privacy toggles (consent ledger UI), coach memory view/delete, notifications, export, deletion, app lock, language.

### 5.3 Learn

- **FR-LE-1** Ten principles as curriculum spine; 36 stories in six tracks with lesson + voice drill each; growth plans, guides, lessons.
- **FR-LE-2** Checkup, Untangle, insight/For-You engines with tested logic; AI-generated insight only via gateway with consent-scoped context.
- **FR-LE-3** Life-chapter tracks (incl. Rebuild) from SOVA PR #3 content, mapped to stage; content personalisation by stage/expectations without exposing private data to partner/coach beyond consent.
- **FR-LE-4** Content management via existing web admin/content store; every content item reviewed for safety claims (no medical/therapy promises).
- **FR-LE-5** Free vs Plus Learn depth defined by entitlements (§5.8); beta free limits designed in Phase 1 even though charging starts Phase 2 **[DECIDED Q7]**.

### 5.4 Coach and AI gateway

- **FR-AI-1 Gateway boundary [DECIDED Q3]:** all model calls go through one gateway module (evolving `packages/ai`); no direct provider calls elsewhere (lint-enforced, following existing `us`-function import-block pattern). Provider interface supports Claude and Gemini; primary + fallback configured, not hard-coded.
- **FR-AI-2 Crisis pre-check:** deterministic detector (EN/Hinglish/Hindi) runs before any model call on coach, check-in, mediator, and Match chat inputs **[PROPOSED Match chat inclusion]**; on trigger, model is skipped, fixed response with Tele-MANAS 14416 / 112 / Women Helpline 181 returned, daily coach limit not consumed, event counted without prompt logging. Mediator crisis-stop uses same detector.
- **FR-AI-3 Consent-scoped context:** coach context assembled only from (a) member's own private data, (b) derived cues covered by partner opt-in grants. `coach_service` DB role cannot read `shared` schema; gateway must not circumvent via privileged role.
- **FR-AI-4 Cost controls (port SOVA PR #2):** per-call timeout; per-member daily token budget; atomic coach-message cap by plan (free vs Plus fair-use); service-wide spend cap; circuit breaker with graceful degradation message; failures logged without prompts; metrics exported to founder dashboard.
- **FR-AI-5 Memory:** visible memory notes in settings; member can view, edit **[PROPOSED]**, delete; deletion removes from future context (tested); saved notes distinct from auto-memory; SOVA PR #4 as reference.
- **FR-AI-6 Language:** English + conversational Hinglish coach; voice input on free-text answers; language preference persisted; crisis responses localised.
- **FR-AI-7 Eval gate:** Surrender eval set (15 coaching scenarios ×2 + 40 safety messages, must-flag failures fail) plus added Hinglish/Hindi crisis cases **[DECIDED Q3]** runs in CI on any prompt/model/provider change; results recorded per release.
- **FR-AI-8 Provider selection eval [DECIDED Q3]:** before or during Phase 1, run identical eval suite + latency/cost measurement against Claude and Gemini on: safety must-flag rate, coaching quality (rubric-scored **[PROPOSED human rating by Mukund + scripted checks]**), Hinglish quality, p50/p95 latency, cost per coach message at expected token lengths. Decision recorded in decision log; loser configured as fallback; fallback behaviour tested (provider outage drill).
- **FR-AI-9 No cross-member caching** of personal coach guidance (SOVA PR #1 lesson); any AI cache is per-member, consent-scoped, and purgeable.

### 5.5 Consent ledger

- **FR-CO-1 [DECIDED Q6]** First-class ledger table(s): grantor, grantee/scope, share type, granted_at, revoked_at, consent version, surface/prompt id. Share types at minimum: check-in visibility, cycle empathy cues, partner-coach derived cues, expectations/family profile share, photo reveal, family share link.
- **FR-CO-2** Default state for every share is off, including for existing members when a new share type launches (SOVA PR #1 reset-off pattern).
- **FR-CO-3** Just-in-time prompts in plain language: what is shared, with whom, what is *not* shared, how to revoke. No pre-ticked boxes, no bundled consent.
- **FR-CO-4** Revocation immediate and server-enforced (RLS/API checks consult ledger, not cached client state); revocation does not delete already-delivered derived cues already seen, and UI says so honestly **[PROPOSED wording]**.
- **FR-CO-5** Owner-visible consent history in settings; export includes ledger.
- **FR-CO-6** Family share links: scoped, expiring (48h for Match **[from SOVA design]**), revocable, noindex, minimal data.

### 5.6 Us

- **FR-US-1 Pairing:** two-way request/accept/decline; 10-char codes, 48h expiry, replaced on acceptance; uniform errors; wrong-code rate limit; web invite landing; one active pairing per member **[PROPOSED confirm]**; unpair/leave-space semantics defined and tested.
- **FR-US-2 Couple chat:** realtime (transport verified in Phase 0/2; Supabase Realtime first, dedicated service only if proven necessary); encrypted envelope pattern extended where applicable; reporting; discreet notifications; coach-insight cards only with both partners' consent **[PROPOSED]**.
- **FR-US-3 Mediator:** turn-taking structured sessions; `mediator_service` role separation; encrypted `topic_messages`; per-partner language replies (verified PR #44); crisis stop with neutral message + private helplines to each partner separately; mediator never reads private schema except fixed-category safety-note function.
- **FR-US-4 Agreements:** two-signature shared agreements (Surrender main + tests), version history, both-party visibility only.
- **FR-US-5 Cooling-off:** 20-minute buffer spec (SOVA) on Surrender rules engine; either partner can invoke; mediator/chat behaviour during cooling-off defined.
- **FR-US-6 Daily question / play / sparks:** one deduplicated set, real backend, both-answer reveal rules **[PROPOSED]**; preview versions deleted if superseded.
- **FR-US-7 Family-visit balance:** one Maika/Sasural ledger (SOVA PR #8 + Surrender visits), both partners see ledger, entries attributable, no scorekeeping shaming copy.
- **FR-US-8 Circles / weekly / rhythm / room / vault:** ship only routes verified real with tests; otherwise kill-list or defer explicitly. No sample-data route reachable in production.
- **FR-US-9 Reporting/blocking/unpair:** report chat/mediator content; block stops contact; unpair closes shared space; safety records retained per policy (§8.2).

### 5.7 Match

- **FR-MA-1 Eligibility [DECIDED Q4/Q5]:** single, 21+ locked DOB, phone verified, selfie liveness passed, `MATCH_ENABLED` flag on, safety review signed off. Ineligible members cannot access Match API/DB objects.
- **FR-MA-2 Layered verification [DECIDED Q4]:** selfie liveness required; optional ID badge via licensed provider; SOVA stores verification status/timestamp/provider reference only, never government ID images/documents; dev placeholder verification removed before opening.
- **FR-MA-3 Profile/pool:** values-first profile from expectations; same-city-first preference, member controls who they see, honest compatibility scores with reasons (SOVA PR #9); weekly suggestions cadence (Surrender handler) **[PROPOSED reconcile cadence in Phase 3 design]**.
- **FR-MA-4 Photo reveal:** mutual consent grant via ledger; revoke hides photos going forward.
- **FR-MA-5 Guided chat:** prompt-guided conversations, crisis/abuse detection, report/block in-chat, no contact-detail exchange pressure patterns **[PROPOSED policy]**.
- **FR-MA-6 Family share:** optional 48h revocable link, minimal profile, consent-ledger recorded.
- **FR-MA-7 Report/block:** immediate separation, pool/chat exclusion, moderation queue, repeat-offender handling, appeals process **[PROPOSED]**.
- **FR-MA-8 Pairing transition:** entering Us hides Match server-side; Match profile/chats handled per retention policy; re-entry after unpair requires re-verification of status **[PROPOSED]**.

### 5.8 Commerce and entitlements

- **FR-CM-1 [DECIDED Q7]** Entitlements built in Phase 0/1, charging from Phase 2 (Us). Plans: Free, SOVA Plus (solo), Couple Plan (one subscription unlocks both partners), Match Premium (Phase 4).
- **FR-CM-2** RevenueCat as purchase/entitlement source of truth on mobile (webhook verified real); webhook writes subscriptions via narrow DB functions; idempotent event handling; sandbox-tested purchase/restore/cancel/refund/grace.
- **FR-CM-3** Free limits **[PROPOSED starting point, tune with beta data]:** daily check-in and core Learn free; capped coach messages/day; advanced Learn tracks, deeper coach memory/tools, full Us features in Plus/Couple. Limits enforced server-side, messaged honestly, crisis responses never paywalled or counted.
- **FR-CM-4** Couple-plan linkage: entitlement follows pairing state; unpair/re-pair/cancel edge cases tested; neither partner can see the other's payment details.
- **FR-CM-5** Web payments only if compliant with store policies and tax/GST handling **[PROPOSED decision before Phase 2]**; SOVA PR #10 as design reference, not code merge.
- **FR-CM-6** Pricing in INR, India-first; no dark-pattern trials; cancellation as easy as purchase.

### 5.9 Web, waitlist, founder dashboard

- **FR-WEB-1** Next.js site rebranded SOVA: landing, expectations quiz + shareable result, waitlist, partner invite landing, legal pages (privacy/terms/grievance), app serving as existing.
- **FR-WEB-2** Closed-beta invite management: batches, codes, cohort tagging for metrics.
- **FR-WEB-3** Founder dashboard (Gate 1 evolved): activation, retention, coach cost/user, safety events, paywall conversion (Phase 2+), Match pool health (Phase 3+); TOTP-protected; no raw private content in dashboard.
- **FR-WEB-4** Admin: content management, user safety actions (report queue Phase 2+), feature flags; least-privilege roles; audit log **[PROPOSED]**.

### 5.10 i18n and notifications

- **FR-I18N-1** English + Hinglish UI strings with key-parity test (existing); coach Hinglish; crisis copy localised and reviewed by native speaker **[PROPOSED]**; full Hindi UI as Phase 4 candidate.
- **FR-NOT-1** Push opt-in, reminder settings, discreet default wording for coach/Us/Match (SOVA PR #6 design); no sensitive payload content; quiet hours **[PROPOSED]**; push token hygiene (pgTAP-covered table exists).
- **FR-NOT-2** Notification consent separate from sharing consent; revoking notifications never affects data sharing and vice versa.

---

## 6. Architecture

### 6.1 Repositories

- **Implementation repo: `mjangid7/sova-x-surrender`** (created by Mukund, 20 Dec 2026). All implementation lands here, seeded from the `surrender-app` base **[DECIDED Q1]** with SOVA modules ported in. Seeding method (fresh history vs preserved history) is a Phase 0 decision **[PROPOSED: preserve surrender-app history if seeding mechanics allow, for blame/audit; otherwise snapshot with provenance note]**.
- **Reference repos (read-only, do not touch):** `mjangid7/surrender-app` (base source) and `mjangid7/sova` (port source, frozen as reference after extraction **[DECIDED Q1/Q8]**). No commits, branches, PRs, issues, or settings changes in either.
- **Pre-implementation checklist item — repo visibility:** `sova-x-surrender` was **public as of Mukund's check on 20 Dec 2026**. Before seeding it with the surrender-app codebase (which contains safety logic, prompts, eval sets, and product IP), Mukund should confirm intended visibility — private is strongly recommended **[PROPOSED]** — and check for any secrets in history before pushing (gitleaks). This PRD does not change repo settings.

### 6.2 Stack (surviving base)

- **Monorepo:** pnpm workspaces + Turborepo, TypeScript, Node 22. Mobile is a real workspace (no SOVA-style npm/Yarn drift).
- **Mobile:** Expo (iOS/Android/web), EAS builds. Voice input, push via Expo, app lock native-only.
- **Web:** Next.js (waitlist, quiz, invite landing, dashboard, admin, legal), Vercel deploy as existing.
- **Backend:** Supabase — Postgres, Auth (phone OTP), Storage, Deno edge functions. No second backend; no Redis/MinIO/BullMQ carry-over from `sova`. Background work via `jobs` edge function + schedule. A small dedicated service (realtime/mediator/AI gateway) only if edge functions demonstrably pinch, with the same DB role wall.
- **Packages:** `packages/ai` (AI gateway boundary), `packages/server` (server logic, jose/postgres), `packages/shared` (Zod schemas, engine/content, i18n), `packages/ui` (Teal & Cream tokens after reskin). Package names renamed from `@surrender/*` to SOVA scope during Phase 0 rebrand **[PROPOSED]**.
- **Payments:** RevenueCat (mobile IAP) + webhook edge function.
- **CI:** typecheck, ESLint, Prettier, Vitest (mobile/web), pgTAP against fresh Supabase, Deno typecheck, AI eval, gitleaks, telemetry-privacy test. Keep SOVA's Playwright E2E approach for critical journeys **[PROPOSED]**.

### 6.3 Database schemas and the privacy wall

Existing verified schemas — adopt and extend, do not rename (Appendix A correction 8):

| Schema | Contents | Who can read |
|---|---|---|
| `core` | Member identity, DOB/age, stage, plan/entitlements, devices, consent ledger **[PROPOSED placement]**, feature flags | Owner-scoped RLS; service roles as needed |
| `private` | Check-ins, expectations, reflections, cycle logs, coach conversations/memory | Owner only; `coach_service` for coach functions; **never partner, never `mediator_service`** |
| `shared` | Pairing, agreements, couple chat, mediator topic messages (encrypted envelope), daily questions, family ledger | Both partners, consent-scoped; `mediator_service` for mediator; **`coach_service` revoked** |
| `ops` | Jobs, metrics counters, safety/report queues, audit logs | Ops/admin roles only; no member access |

Proposed domain additions (as tables within the four schemas, or new schemas only if role separation demands it **[PROPOSED]**): Match profile/pool/introductions/verification/reports (isolated; invisible to paired members at DB level), content (principles/stories/lessons/chapters), commerce (subscriptions, couple-plan linkage, billing events). Every new table ships with: RLS policies, pgTAP leak tests (wrong-reader refusal), consent-ledger integration where sharing is involved, export/deletion coverage.

**Service roles (verified pattern, extend consistently):**
- `coach_service`: `core` + `private` only; `revoke all on schema shared`.
- `mediator_service`: `core` + `shared` only; no `private` table access; one fixed-category safety-note function crosses the wall.
- `match_service`: Match tables + minimal `core` eligibility reads; no `private`/`shared` content access **[PROPOSED]**.
- `billing` webhook: narrow DB functions only, no broad table access.
- Edge functions connect as the narrowest role; lint blocks cross-boundary imports (existing `us` pattern).

### 6.4 Edge functions

Existing: `me`, `us`, `match`, `billing`, `account`, `jobs`, `verification`, `_shared` — thin wrappers over `packages/server`. Additions **[PROPOSED]**: consent endpoints (or within `me`/`us`), AI gateway endpoints (within `me`/`us`/`match` via `packages/ai`, crisis pre-check first), report/moderation endpoints. Direct table reads only for core non-private data under RLS; everything private through functions, per existing pattern.

### 6.5 AI gateway architecture

Single module boundary (`packages/ai` evolved): crisis pre-check → consent-scoped context assembly → cap checks (member budget, message cap, service spend) → provider call (primary, timeout, circuit breaker) → fallback provider on failure → response safety check → usage accounting without prompt logging. Streaming preserved for coach. Provider keys server-side only. Eval harness targets the gateway, not raw providers, so provider swaps are regression-tested end to end.

### 6.6 Porting list from `sova` (reference implementations, not merges)

| Port item | Source in `sova` | Lands in `sova-x-surrender` as |
|---|---|---|
| OTP hardening rules (caps, lockout, HMAC codes, terms, boot checks) | PR #2 (merged) | Supabase Auth config + edge-function guards + tests |
| Two-way pairing protocol (10-char, 48h, uniform errors) | PR #2 (merged) | `shared` schema tables + `us` function + web invite |
| Crisis detector + helplines, skip-model | PR #1 (merged) | Gateway pre-check + mediator stop + check-in path |
| Default-off consent, derived cues | PR #1 (merged) | Consent ledger (§5.5) + RLS enforcement |
| AI caps, circuit breaker, metrics | PR #2 (merged) | Gateway (§6.5) + founder dashboard |
| Life-stage content incl. Rebuild | PR #3 (merged) | Learn chapter tracks |
| Reporting + discreet notifications | PR #6 (merged) | Us/coach/Match reporting + push design |
| DOB lock, age gates | PR #7 (merged) | Identity (§5.1) |
| India fit, Family Time Balance | PR #8 (merged) | Family-visit ledger, Hinglish check-in guidance |
| Coach memory design | PR #4 (draft at check) | Reference for memory UX/rules; Surrender visible memory is base |
| Real-or-removed lessons (export/lock/voice/selfie stubs) | PR #5 (draft at check) | Kill-list criteria; selfie liveness design for Match |
| Match pool, same-city honest scores | PR #9 (open-ready at check) | Match pool/scoring design (§5.7) |
| Paywall, free limits, store/web payments | PR #10 (draft, stacked on #9) | Commerce design (§5.8) on RevenueCat base |

PR states must be re-verified at implementation start (both repos were actively merging on 20 Dec 2026); ports read final merged code where available. `sova` is frozen after extraction: no new features there, reference only.

### 6.7 Realtime

Couple chat/mediator transport is an Appendix A unknown. Phase 0/2 task: verify current Surrender live-Us transport (PRs #40–#47 mention live Us updates), load-test, and only then decide Supabase Realtime vs dedicated service. Presence/typing indicators are optional and must respect discreet-notification and consent rules.

---

## 7. Data and consent model

### 7.1 Data model essentials

- **Member** (`core`): phone identity, locked DOB, gender (fixed lists, server-enforced), stage/chapter, plan/entitlement, terms/consent versions, devices/push tokens.
- **Consent ledger** (`core` **[PROPOSED]**): §5.5. The ledger, not client state, is the authority for every share.
- **Private Me** (`private`): expectations, check-ins, reflections, cycle logs, coach conversations/messages/memory notes, Learn progress.
- **Shared Us** (`shared`): pairing/invites, agreements + versions, chat messages, mediator sessions/topic messages (encrypted envelope), daily-question answers, cooling-off state, family ledger entries.
- **Match** (isolated): profile, eligibility, verification status, suggestions/introductions, guided chats, photo-reveal grants, family links, reports/blocks.
- **Commerce** (`core`/`ops`): subscriptions, entitlements, couple-plan linkage, billing events (RevenueCat), free-limit counters, AI usage counters.
- **Ops** (`ops`): report queue, safety events (no prompt content), audit logs, job state, metrics aggregates.

**Deletion semantics [PROPOSED, to confirm with legal]:** deleting an account deletes `private` data and identity; `shared` data is handled per leave-space rules (partner retains their copy of shared artefacts minus deleted member's private contributions where feasible); Match data deleted except safety records retained under a defined schedule; billing records retained as legally required; consent ledger retained in anonymised form for audit. Export includes private, shared (own view), ledger, and entitlement history.

### 7.2 Consent enforcement points

RLS policies consult ledger for shared reads; edge functions check ledger before assembling coach context, empathy cues, photo reveal, family links; AI gateway receives derived cues only; revocation propagates immediately (no long-lived caches of shared data); consent changes audit-logged in `ops`.

---

## 8. Safety, compliance, metrics, risks

### 8.1 Safety and moderation operations

- Crisis: detector + fixed helplines (§5.4); mediator stop; check-in/coach/Match-chat coverage; regular eval + red-team cases **[PROPOSED cadence]**; helpline numbers verified before each phase launch.
- Reporting: in-context report on coach replies, couple chat, mediator, Match chat/profile; block; moderation queue in admin; response-time targets and escalation (self-harm, violence, child safety, illegal content) documented in runbook **[PROPOSED targets set by Mukund before Phase 2]**.
- Abuse prevention: pairing-code rate limits, OTP caps, Match fake-profile signals, repeat-report handling, discreet notifications to reduce partner-surveillance risk.
- Staffing honesty: Match (Phase 3) and Us (Phase 2) do not open without named moderation coverage; feature flags allow instant surface shutdown.

### 8.2 Privacy and compliance (India)

- **DPDP Act alignment:** lawful basis/consent records (ledger), purpose limitation, data minimisation (especially cycle, selfie, verification), export/deletion rights, grievance officer/channel, breach notification process. Legal review required; existing docs flag legal/helpline details as unverified — closing that is a Phase 1 gate.
- **Age:** 18+ app, 21+ Match, locked DOB; under-18 refusal; no marketing to minors.
- **Sensitive data:** cycle/health-adjacent data owner-only by default, derived cues only; selfie/liveness data minimised, retention-bound, never government-ID storage **[DECIDED Q4]**; provider data-processing terms reviewed for AI, liveness, ID badge, RevenueCat.
- **AI transparency:** coach clearly labelled AI, not a therapist; crisis copy reviewed; no medical diagnosis/treatment claims.
- **Store compliance:** Apple/Google policies for dating, UGC moderation, subscriptions, account deletion in-app.

### 8.3 Metrics per phase

| Phase | North-star / key metrics | Guardrail metrics |
|---|---|---|
| 1 Beta | Activation (invite→first check-in), D7/D30 retention, check-ins/week, Learn completion, coach sessions/user | Coach cost/active user, crisis-response correctness (eval + audit), export/deletion success, crash-free rate |
| 2 Us + paywall | Pairing rate, both-partner activation, Us weekly active couples, Plus/couple conversion, trial→paid | Leak-test pass rate (must be 100%), report rate + moderation response time, consent revoke rate (trust signal), refund rate |
| 3 Match | Eligible pool per city, suggestion→conversation rate, photo-reveal rate, guided-chat completion | Report/block rate, verification pass/fail + bias monitoring, fake-profile rate, safety incident count |
| 4 Scale | Revenue, LTV/CAC, couple-plan share, Match premium conversion | AI cost/revenue ratio, moderation SLA attainment, retention by cohort |

Telemetry remains minimised and privacy-tested; founder dashboard shows aggregates, never raw private content.

### 8.4 Open risks and unknowns (from Appendix A + decisions)

1. **Realtime transport** for couple chat unverified — Phase 2 dependency.
2. **Match pool/scoring depth** inside `@surrender/server` unverified — Phase 3 design must verify before building on it.
3. **RLS literally on every table** strongly suggested, not exhaustively verified — Phase 0 audit must enumerate every table/policy.
4. **Production env readiness:** dev fallbacks exist; kill list + boot checks must prove production cannot run them.
5. **SOVA per-module depth** behind 17 module names unverified; agreements persistence absent there (Surrender base covers it); stub mechanics for PR #5 features unverified — port designs, not assumptions.
6. **Neither repo built/test-run** in verification; Phase 0 starts with green build/test baseline in `sova-x-surrender`.
7. **Store/payment production configuration** and legal/helpline verification outstanding.
8. **Scope risk:** five products in one; phase gates exist to stop scope creep — new features enter via phase scope change, not silently.
9. **AI cost/quality:** provider eval may show neither provider meets safety + cost bar at free limits; mitigation is tighter free caps, routing, or delayed beta — not weaker safety.
10. **Repo visibility:** `sova-x-surrender` public at creation check — confirm private before seeding (§6.1).

---

## 9. Implementation roadmap

Relative sequencing only — no dates. Effort estimates need Mukund's capacity input (solo vs assisted, hours/week, review bandwidth). Workstreams are PR-sized: each should be one reviewable PR (or a short stack) with tests, not a phase-sized branch. All work lands in **`mjangid7/sova-x-surrender`**; `sova` and `surrender-app` are read-only reference (§6.1).

### 9.1 Pre-implementation checklist (before first commit)

- [ ] Mukund authorises implementation and lifts read-only constraint for `sova-x-surrender` only.
- [ ] Confirm `sova-x-surrender` visibility (public as of 20 Dec 2026 check — private recommended) before seeding.
- [ ] Re-verify PR states in both reference repos (actively merging on 20 Dec 2026).
- [ ] Decide seeding method/history preservation; run gitleaks on seed; rotate any secret ever committed anywhere.
- [ ] Confirm Supabase project(s), RevenueCat, AI provider keys, EAS, Vercel ownership and environments (staging vs production separation).

### 9.2 Sequenced workstreams

**Phase 0 — Foundation**
1. Seed `sova-x-surrender` from `surrender-app`; green baseline (install, typecheck, unit, pgTAP, web build) in CI. *Depends on: checklist.*
2. Kill-list audit doc + deletions/hard-flags: preview sample-data, dev fallbacks, dual-provider agent, naming remnants, stale docs. *Depends on: 1.*
3. Rebrand: SOVA naming/copy, Teal & Cream token reskin, package scope rename, web/legal rename. *Depends on: 2 (avoid reskinning dead screens).*
4. RLS/role audit: enumerate every table/policy/role; close gaps; pgTAP coverage to 100% of tables. *Depends on: 1; parallel with 2–3.*
5. Consent ledger schema/API/settings skeleton + pgTAP. *Depends on: 4.*
6. Auth hardening port + DOB lock/age gates + tests. *Depends on: 1; parallel.*
7. AI gateway: crisis pre-check, caps/circuit breaker/metrics, provider abstraction, eval CI gate. *Depends on: 2 (dual-provider removal), 5 (context consent).*
8. Entitlements skeleton + free-limit counters + feature flags (Us/Match/paywall). *Depends on: 1; parallel.*
9. Production readiness: env/boot checks, deploy pipeline, staging seed accounts, backup check. *Depends on: 2, 6.*

**Phase 1 — Me + Learn + Coach beta**
10. Provider eval (Claude vs Gemini) + decision record + fallback drill. *Depends on: 7.*
11. Onboarding/expectations/Today/check-in polish on rebranded shell; life-chapter content port. *Depends on: 3, 6.*
12. Coach memory view/delete verification; free-limit UX; crisis copy + helpline verification. *Depends on: 7, 8, 10.*
13. Waitlist→beta invites, founder dashboard metrics, legal pages final, grievance flow. *Depends on: 3.*
14. Closed beta release (store closed tracks / TestFlight), cohort batches, metrics review gate. *Depends on: 9–13 + Phase 1 gates §4.2.*

**Phase 2 — Us + paywall**
15. Pairing port + web invite + unpair/leave-space. *Depends on: 5, 6.*
16. Consent-activated shares (cycle cues, partner-coach derived cues, check-in visibility). *Depends on: 5, 15.*
17. Realtime verification + couple chat hardening + reporting + discreet notifications. *Depends on: 15.*
18. Mediator hardening (crisis stop, languages, encryption verification), agreements/cooling-off/daily question/family ledger deduplication. *Depends on: 15–17.*
19. Paywall: Plus + couple plan, RevenueCat production config, free-limit enforcement, purchase/restore/refund testing. *Depends on: 8; parallel with 15–18.*
20. Moderation queue + runbook + staffing; Us launch gate review (§4.3). *Depends on: 17–19.*

**Phase 3 — Match**
21. Eligibility + layered verification (liveness vendor, optional ID badge provider), remove dev placeholder. *Depends on: 6, 8.*
22. Pool/scoring reconciliation (PR #9 design + Surrender handler depth verification), suggestions, guided chat, photo reveal, family link. *Depends on: 5, 21.*
23. Report/block ops, fake-profile signals, safety review, legal review, city/cohort pool gate. *Depends on: 20, 22.*
24. Match opening behind flag, staged cohort. *Depends on: 21–23 + §4.4 gates.*

**Phase 4 — Monetise and scale**
25. Match premium, pricing experiments, annual plans. *Depends on: 19, 24.*
26. Cost/scale hardening (AI routing, realtime scale decision, SLOs, pen test), Hindi UI, public launch. *Depends on: metrics from Phases 1–3.*

### 9.3 Definition of done (every workstream)

- Code + tests in same PR; pgTAP leak tests for any new/changed table or policy; AI eval green for any prompt/model/provider/context change.
- Consent/privacy review: what data, which schema, which roles, which ledger grants, export/deletion coverage.
- No sample data, stubs, dev fallbacks, or TODO-as-feature in production paths; feature flags default off for unlaunched surfaces, enforced server-side.
- Docs updated in same PR (README/docs match code); decision log updated if a decision changes.
- Telemetry: aggregate metrics only, privacy test passes; no prompt/private content in logs.
- Rollback/feature-flag-off path identified for user-facing changes.

### 9.4 Testing strategy

- **Database/privacy:** pgTAP per table (RLS wrong-reader refusal), role-wall tests (`coach_service`/`mediator_service`/`match_service`), consent revocation immediacy, eligibility enforcement.
- **Unit/integration:** Vitest mobile/web (existing 19+6 files as base), server-function tests, Deno typecheck, pairing/auth/caps/billing entitlement suites ported/adapted from SOVA test themes (pairing-login, safety-privacy, ai-budget, privacy-reporting).
- **E2E:** Playwright critical journeys (onboarding, check-in crisis path, export/delete, pairing, purchase sandbox, report/block).
- **AI:** eval set in CI (15×2 scenarios + 40 safety + Hinglish/Hindi crisis), provider comparison eval, fallback/outage drill, cost-cap trip tests.
- **Security:** gitleaks, dependency audit, telemetry-privacy test, boot-check tests, periodic pen test before Match/public launch **[PROPOSED]**.
- **Release gates:** phase gates §4 are hard gates; a phase does not open on a date, it opens when its gate evidence exists.

---

## 10. Explicit non-goals

1. **No touching reference repos.** No changes to `mjangid7/sova` or `mjangid7/surrender-app`; implementation only in `mjangid7/sova-x-surrender`.
2. **No second backend.** No Fastify/Redis/MinIO/BullMQ revival alongside Supabase; dedicated service only on proven need with same role wall.
3. **No fake features.** No preview/sample-data/stub/dev-fallback surface in production, ever **[DECIDED Q8]**.
4. **No swipe/feed dating.** Match is values-first introductions; no endless swiping, public feeds, or engagement bait.
5. **No therapy/clinical claims.** Coach is not a therapist; no diagnosis, treatment, or medical advice positioning.
6. **No government-ID storage.** ID badge via licensed provider holding documents; SOVA stores status only **[DECIDED Q4]**.
7. **No default-on sharing, no data sale, no ads** **[PROPOSED ads exclusion — confirm]**; consent ledger governs all sharing **[DECIDED Q6]**.
8. **No full design rebuild** before launch; reskin only **[DECIDED Q2]**.
9. **No Match before safety gate**, no Us before leak-test gate, no charging before Phase 2 **[DECIDED Q5/Q7]**.
10. **No under-18 users; no under-21 Match;** no marketing to minors.
11. **No wholesale merge of SOVA draft PRs**; port as modules/specs with tests.
12. **No committed launch dates in this PRD**; sequencing + gates govern, estimates after capacity input.

---

## Appendix — Traceability

- Decisions: `decisions.md` Q1–Q8 (20 Dec 2026).
- Parity evidence and verification corrections: `parity-and-super-app-blueprint.md` §2–§6 + Appendix A (20 Dec 2026, ~13:50 IST).
- Inventories: `sova-inventory.md`, `surrender-inventory.md`.
- Implementation repo: `mjangid7/sova-x-surrender` (created 20 Dec 2026; public as of check — see §6.1/§9.1). Reference repos read-only.
- Open **[PROPOSED]** items needing Mukund's call are tagged inline; the largest are: seeding/history method, repo visibility, chapter-lock adoption, free-limit numbers, web payments, moderation targets, Match cadence/pool thresholds, ads exclusion, Hindi UI timing.

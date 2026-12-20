# SOVA × Surrender — Decision Log

Started 20 December 2026. Read-only on both repos until Mukund says otherwise.

## Open questions (in dependency order)
1. Surviving codebase / backend foundation
2. Product name, brand and design system
3. AI provider (Claude vs Gemini vs gateway + eval)
4. Match verification (licensed ID vs selfie liveness, no govt ID vs defer Match)
5. Launch scope and phasing (Me+Learn+Coach first vs Us in beta vs Match timing)
6. Consent defaults (partner-coach opt-in, cycle sharing, photo reveal, family share)
7. Monetisation (free limits, couple plan, store + web payments timing)
8. Kill list (preview sample-data UI, stub features, duplicate docs, dual provider)

## Decisions
- Q1 Surviving codebase: **Surrender as base, rebranded as SOVA** (decided 20 Dec 2026). Port SOVA pairing/auth-hardening/crisis/AI-caps/consent/Match-paywall designs in; freeze `sova` as reference once ported. Still read-only on both repos until Mukund authorises implementation.
- Q2 Name/brand/design: **SOVA brand and voice, Surrender design system reskinned** into Teal & Cream tokens (decided 20 Dec 2026). Keep component kit/layout/voice-first patterns; no full redesign before launch.
- Q3 AI provider: **One AI gateway; primary provider chosen by eval** (decided 20 Dec 2026). Gateway owns crisis pre-check, consent-scoped context, token/spend caps, timeouts, no-prompt logging. Run Surrender eval set + Hinglish/Hindi crisis cases against Claude and Gemini on quality/safety/latency/cost; loser stays as fallback behind same interface.
- Q4 Match verification: **Layered** (decided 20 Dec 2026). Selfie liveness + locked DOB + phone verification required for all Match users; optional ID-verified badge via licensed provider holding documents (we never store govt ID images). Match stays flag-gated until built and safety-reviewed.
- Q5 Launch scope/phasing: **Me + Learn + Coach beta first, Us next, Match last** (decided 20 Dec 2026). Us opens after pairing/consent/discreet notifications/reporting ported and leak-tested; Match opens only when layered verification, report/block ops and pool quality are ready.
- Q6 Consent defaults: **Default-off, explicit opt-in per share** (decided 20 Dec 2026). Private Me data never partner-visible by default; each share (check-ins, cycle, coach context, family profile, photo reveal) is its own revocable toggle recorded in a first-class consent ledger; just-in-time prompts, default state always off.
- Q7 Monetisation: **Free beta, entitlements built now, paywall at Us** (decided 20 Dec 2026). Free limits designed during beta (check-in, Learn, capped coach messages); SOVA Plus + one couple plan when Us opens; Match premium with Match phase.
- Q8 Kill list: **Aggressive kill list now** (decided 20 Dec 2026). Preview/sample-data UI, stub/fake features, dev-mode fallbacks (scripted coach, in-memory stores, dev login), dual-provider local agent, Surrender naming remnants and stale duplicate docs are deleted or hard-flagged off with owner/date as the first implementation step; nothing fake ships as real. `sova` frozen as reference after module extraction.

## Status
All 8 questions decided 20 Dec 2026. Mukund created `mjangid7/sova-x-surrender` on 20 Dec 2026 as the implementation repo, to be used once the implementation plan is ready. Do not touch `sova` or `surrender-app` — they stay read-only reference. Note: `sova-x-surrender` was public as of 20 Dec 2026 14:06 IST check.

## Prepared briefs for Q2–Q8 (pending Mukund's decisions; recommendations from blueprint + Appendix A)
- Q2 Name/brand/design: Recommend product name SOVA ("Surrender" is a working title in its README); pick ONE design system — Surrender dark/visual/voice-first vs SOVA Teal & Cream Sanctuary — port screens, don't blend token sets.
- Q3 AI provider: Recommend provider-agnostic gateway, primary chosen by running Surrender's eval set (15 scenarios x2 + 40 safety) against Claude vs Gemini; SOVA caps/circuit-breaker/metrics in front either way; kill the dual-provider setup.
- Q4 Match verification: Genuine fork — Surrender awaits licensed ID provider (records verified/failed, never document) vs SOVA selfie liveness, no govt ID. Also option: defer Match (flag already gates it) and decide before Phase 4.
- Q5 Launch scope/phasing: Recommend blueprint order — foundation/consent -> Me+Learn+Coach beta -> Us -> gated Match -> paywall/launch; solo value/revenue before riskiest dating surface. Note verification upgraded Surrender Us (chat/mediator real), so Us-in-beta is more credible than first pass suggested.
- Q6 Consent defaults: Recommend SOVA explicit opt-in model (partner-coach derived cues only, cycle sharing default-off, photo reveal, family share) as revocable consent ledger, enforced by Surrender RLS roles; Surrender currently only records consent_at/version.
- Q7 Monetisation: Surrender RevenueCat webhook is real; SOVA PR #10 has free-limit/paywall design (draft, stacked on #9). Couple plan (one sub unlocks both) is same idea both sides — keep. Decide free limits + store vs web payment timing.
- Q8 Kill list: Surrender preview sample-data UI (src/preview/) vs now-real Us routes — audit overlap; SOVA stub export/app-lock/voice/selfie (PR #5 draft); duplicate docs; dual AI provider; whichever backend loses Q1. Rule: kill or finish, never ship as if real.

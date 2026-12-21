# Phase 0 — Foundation checklist

Goal: one codebase, honestly named, no fake surface, safety/consent/AI
foundations in place before any user-facing beta.
Full spec: [PRD §4.1 and §9](prd-and-roadmap.md).

## Pre-implementation

- [x] Implementation authorised for `sova-x-surrender` only (20 Dec 2026).
      `sova` and `surrender-app` remain read-only reference; do not modify them.
- [x] Repository visibility confirmed: **public** (Mukund's decision, 20 Dec 2026).
- [x] Re-verify PR states in both reference repos before porting (done in the
      parity verification pass, 20 Dec 2026).
- [ ] Decide seeding method / history preservation; run gitleaks on the seed;
      rotate any secret ever committed anywhere. (Seed merged with history;
      gitleaks finding owner-deferred — see ops/production-readiness.md.)
- [ ] Confirm Supabase, RevenueCat, AI provider keys, EAS, Vercel ownership
      and staging vs production separation. (Founder manual items.)

## Workstreams (in order)

1. [x] Seed this repo from `surrender-app`; green baseline in CI
       (install, typecheck, unit, pgTAP, web build).
2. [x] Kill-list audit + deletions/hard-flags: preview sample-data UI,
       dev login, scripted coach, in-memory stores, dual-provider local agent,
       "Surrender" naming remnants, stale duplicate docs.
3. [x] Rebrand: SOVA naming/copy, Teal & Cream token reskin in `packages/ui`,
       package scope rename, web/legal rename.
4. [x] RLS/role audit: every table/policy/role enumerated; pgTAP to 100% of tables.
5. [x] Consent ledger: schema + RLS + pgTAP + API + settings skeleton (default off).
6. [x] Auth hardening port (OTP caps/lockout/cooldown) + DOB lock + 18+/21+ gates.
7. [x] AI gateway: crisis pre-check, token/spend caps, circuit breaker,
       no-prompt logging, provider abstraction, eval CI gate.
8. [x] Entitlements skeleton + free-limit counters + feature flags (Us/Match/paywall).
9. [x] Production readiness: env/boot checks, deploy pipeline, staging seed
       accounts, backup/restore check.

## Phase 0 → 1 gate

- Kill-list audit signed off; production build contains no sample data,
  scripted coach, dev login or in-memory store.
- No user-facing "Surrender" strings; Teal & Cream tokens applied.
- Consent grant/revoke/list works; revocation immediate; pgTAP wrong-reader refusal.
- Crisis messages skip the model in tests (EN/Hinglish/Hindi); caps trip in staging;
  AI eval runs in CI and fails on must-flag safety misses.
- OTP hardening + under-18 refusal + DOB lock tested server-side.
- Full suite green: pgTAP, mobile, web, AI eval, gitleaks, typecheck/lint.

Gate evidence: [phase-0-gate.md](phase-0-gate.md). Codebase gate passes;
beta launch still needs the founder manual items in
[ops/production-readiness.md](ops/production-readiness.md).

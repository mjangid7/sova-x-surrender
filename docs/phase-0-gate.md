# Phase 0 → 1 gate verification (issue #10)

Evidence against the PRD §4.1 acceptance criteria, checked 21 December 2026 at
`main` `bcba36d` (PR #22 merge) plus this issue's changes. Verdicts are about
the codebase; the founder manual items in
[ops/production-readiness.md](ops/production-readiness.md) still gate an actual
beta launch.

## Workstream evidence (PRs #11–#22, all merged with green CI)

| Issue | Workstream | Evidence |
| --- | --- | --- |
| #2 | Seed + green CI baseline | Seed merged `8243e0a`; CI runs on every PR (typecheck/lint/test/build, pgTAP, secret scan, AI eval, GitGuardian) |
| #3 | Kill list A–F | #11 production guard `16a12f3`, #13 sample surfaces `e31fad9`, #14 member-state promotion + sample routes/preview deleted `4c7f564`, #15 dev-fallback hardening `24dfcae`, #16 AI consolidation `86db2e7`, #17 docs/naming sweep `704b3d3`; audit in [kill-list-audit.md](kill-list-audit.md) |
| #4 | Rebrand SOVA, Teal & Cream | #12 `9b5df2a` (identity, tokens, brand strings), #17 (`@sova/*` scope, storage-key migration, mobile theme) |
| #5 | RLS/role audit | #18 `9c2f9de`; [rls-role-audit.md](rls-role-audit.md), 45 tables + 1 view, pgTAP leak coverage |
| #6 | Consent ledger | #19 `80145bb`; append-only default-off ledger, revocation stops sharing, export includes ledger |
| #7 | Auth hardening + DOB lock | #20 `3cd17d1`; OTP caps/lockout, locked DOB, 18+ server-side |
| #8 | AI gateway | #21 `2d96eb1`; crisis pre-check EN/Hinglish/Hindi, DB spend caps, circuit breaker |
| #9 | Entitlements + flags + free limits | #22 `bcba36d`; `us_enabled`/`match_enabled`/`paywall_enabled` default off, server-enforced |
| #10 | Production readiness | This change: fail-closed config validation, `/functions/v1/health`, runbook + this gate doc |

## Gate criteria (PRD §4.1)

- **No fake surface in production builds** — preview module and sample routes
  deleted (#14), scripted partner/chat deleted (#13), dev fallbacks refuse
  staging/production (#15), standalone agent server deleted (#16), store
  builds refuse to build without real Supabase config (`app.config.js`).
  ✅ in code; build inspection of a signed store build still to do at beta.
- **No user-facing "Surrender"; Teal & Cream applied** — #12 + #17; remaining
  occurrences are historical docs, applied migrations and deprecated env/storage
  aliases only. ✅
- **Consent ledger** — grant/revoke/list, immediate revocation, pgTAP
  wrong-reader refusal (#19, 48 assertions). ✅
- **AI gateway** — crisis skips the model in tests incl. Hinglish/Hindi cases;
  caps and breaker unit-tested (#21). ⚠️ "caps trip in staging" and the live
  Claude-vs-Gemini eval need deployed staging + API keys (manual items 2–3).
  CI AI-eval job exists and skips until `ANTHROPIC_API_KEY` is added.
- **OTP hardening, under-18 refusal, DOB lock** — server-side tests (#20,
  25 pgTAP assertions). ✅ in code; hosted Auth mirroring is manual item 2.
- **Full suite green** — pgTAP (404 assertions at #22), mobile/web/shared/ai/
  server unit + DB suites, typecheck/lint/prettier/build, Deno check, gitleaks
  secret scan in CI. ✅ per PR; the seeded-history gitleaks finding remains an
  owner-accepted deferral to close before public launch (manual item 4).
- **Us/Match unreachable in Phase 1** — flags default off and enforced
  server-side with honest `403 feature_not_available` (#22); mobile hides the
  surfaces incl. deep links. ✅

## Verdict

**Phase 0 codebase gate: pass.** Every workstream #2–#10 is merged with green
CI and the acceptance criteria are met in code and tests. **Beta launch gate:
not yet** — it additionally needs the founder manual items (workflow renames,
hosted Supabase + secrets + backup rehearsal, eval API keys, gitleaks
rotation decision, store/EAS/RevenueCat identities, legal/grievance), a signed
store-build inspection, and caps/eval proven in staging. None of those are
code changes in this repo except the workflow patch, which only the maintainer
can push.

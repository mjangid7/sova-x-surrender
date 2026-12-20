# Kill-list audit — Phase 0 issue #3

Repo: `mjangid7/sova-x-surrender`, `main` at `8243e0a` (seeded surrender-app base + SOVA docs).
Date: 20 December 2026. Read-only audit; nothing in any repo was changed.
Decisions applied: Q8 aggressive kill list, Q2 rebrand, Q3 AI gateway, Q5 phasing (Me+Learn+Coach beta, Us next, Match last).

**Deferred risk (owner-accepted):** gitleaks found something in history; Mukund chose on
20 Dec 2026 to skip gitleaks cleanup for now and implement. Rotation/history cleanup is
deferred, not done. This audit did not hunt for or reproduce any secret value. Revisit
before any public launch or store submission.

**Method note:** GitHub `search_code` returned 0 results with `incomplete_results: true`
for every query against this freshly seeded repo (indexing lag), so import/usage evidence
below comes from direct file reads (route files, config, headers) plus the verified
20 Dec inventory/blueprint Appendix A. Exact repo-wide occurrence counts (e.g. total
"Surrender" strings) still need a local `grep -ri` in the first implementation PR; sampled
paths are given instead of invented totals.

Verdicts: **delete** · **hard-flag** (keep code, unreachable in staging/production, owner+date) ·
**promote** (move to real location/backend, then delete preview copy) · **keep**.

---

## 1. `apps/mobile/src/preview/` (11 files, ~132 KB)

Key structural finding: preview is **not** cleanly separated. `PreviewProvider` is mounted
unconditionally in `apps/mobile/src/app/_layout.tsx`, the preview store syncs its state to
the server when Supabase is configured (`preview/store.tsx` uses `RemoteState`), and many
real routes import preview modules directly. Tab-level sections are gated by
`config.previewEnabled` (off in staging/production builds, `lib/config.ts` + `eas.json`),
but **`PreviewScreen` itself has no production guard** — preview routes are reachable by
deep link/navigation in a production build and render sample data with only a
"Preview · sample data" note. That is the top kill-list risk.

| Item | Path | Evidence | Verdict | Owner/date |
|---|---|---|---|---|
| Sample content/data (38.6 KB) | `preview/content.ts` | Header: "Sample content and sample data… All of it is placeholder"; exports `PARTNER = "Meera"`, sample questions/counsellors. Imported by `(tabs)/today`, `(tabs)/coach`, `us/*`, `grow/*` routes | **delete** sample data; **promote** date helpers (`today/dayOffset/daysBetween`) to `lib/dates.ts` | TBD |
| Preview store/provider | `preview/store.tsx` | `initialPreview()` sample state; syncs via `RemoteState` when signed in; mounted unconditionally in `_layout.tsx` | **hard-flag now** (mount only when `previewEnabled`), **delete** after routes migrate; stop syncing sample state to server immediately | TBD |
| Scripted partner chat | `preview/partner-chat.ts` | Header: "sample messages… a scripted partner who reads, types and replies. Nothing leaves the phone" | **delete** (real chat = Phase 2 backend) | TBD |
| Chat UI components | `preview/chat-ui.tsx` | Imported by real route `app/us/chat.tsx` (Bubble, LearningCardView, Receipt, TypingDots) but wired to sample partner/seed chat | **promote** presentational components to `components/`, delete seed/sample wiring | TBD |
| Cooling-off drafting helper | `preview/cooling.ts` | Real pattern logic, no sample data; header calls it "preview's stand-in" for AI rewrite | **promote** to `lib/` or `packages/shared` with tests; rename | TBD |
| Rules engine (27.3 KB) | `preview/rules.ts` | Evidence-labelled relationship rules; tested (`test/rules.test.ts` per inventory) | **promote** to `packages/shared` (engine) | TBD |
| Rules UI | `preview/rules-ui.tsx` | Imported by `(tabs)/today` (RuleTip, gated), `us/rhythm`, `grow/rules` | **promote** with rules engine to `components/` | TBD |
| Topic assist / cooling UI | `preview/topic-assist.tsx` | Uses `cooling.ts` + sample `PARTNER` | **promote** logic/UI into real topic flow (Phase 2); **hard-flag** until wired to real partner data | TBD |
| Preview screen chrome | `preview/ui.tsx` | `PreviewScreen` has no env guard; `PreviewNote` = "Preview · sample data"; generic `LinkRow` mixed in | **delete** PreviewScreen/PreviewNote after route migration; **promote** LinkRow to `components/`; interim: add production guard inside PreviewScreen | TBD |
| Us sample sections | `preview/us-sections.tsx` | `UsTop/UsConflict/UsMore` rendered in `(tabs)/us.tsx` only when `previewEnabled`; sample partner/questions | **delete** | TBD |
| Grow sample sections | `preview/grow-sections.tsx` | Rendered in `(tabs)/grow.tsx` only when `previewEnabled`; sample struggles/visits/people | **delete** | TBD |

### Preview-driven routes (reachable, sample-data backed)

These routes import preview content/store directly. Verdict for all: **hard-flag in
staging/production immediately** (route guard redirect when `!previewEnabled`), then
promote to real backend in Phase 2 (Us) or delete.

| Route | Evidence | Verdict |
|---|---|---|
| `app/us/chat.tsx` | imports `preview/chat-ui`, `preview/partner-chat`, `preview/store`, `PARTNER` | hard-flag → promote Phase 2 |
| `app/us/question.tsx`, `play.tsx`, `circles.tsx`, `room.tsx`, `voice.tsx`, `vault.tsx`, `cycle.tsx` | preview content/store + `PreviewScreen` | hard-flag → promote Phase 2 or delete |
| `app/us/rhythm.tsx` | preview rules/content | hard-flag → promote with rules engine |
| `app/grow/love.tsx`, `visits.tsx`, `goal.tsx`, `cycle.tsx` | preview content/store | hard-flag → promote or delete |
| `app/grow/rules.tsx` | preview rules/rules-ui | promote with rules engine |
| `app/try.tsx` | "Try before signing up" linking to preview grow routes, no gate | hard-flag (or keep only if linked tools become real) |
| `app/us/weekly.tsx` | uses real `useUsApi` | **keep** (counter-example: real route) |

Note: this qualifies the verification appendix ("Us substantially real"): the Us tab,
agreements, weekly and `us` backend are real, but chat/question/play/circles/room/voice/
vault/cycle screens are still sample-data front-ends. Do not count them as implemented.

---

## 2. Dev fallbacks in production paths

Most are already well gated; the risk is selection-by-absence-of-env rather than explicit
environment checks. Store builds are protected: `lib/config.ts` throws for
staging/production without Supabase, `app.config.js` repeats the check at build time, and
`eas.json` staging/production set `EXPO_PUBLIC_PREVIEW_FEATURES=false`.

| Item | Path | Evidence | Verdict | Owner/date |
|---|---|---|---|---|
| Dev login (any number, fixed code) | `apps/mobile/src/lib/auth/dev.ts`, selected in `lib/auth/index.tsx` | Gated by `config.devLoginAllowed` (non-store envs only) + build-time throw | **hard-flag / keep for dev**; add CI check that store bundles exclude it | TBD |
| Local Me API + scripted coach reply | `apps/mobile/src/lib/api/local.ts` | "(Development mode: this reply is scripted.)"; selected in `lib/api/index.tsx` when no Supabase | **hard-flag / keep for dev**; selection must also check `devLoginAllowed`, not just env absence | TBD |
| Local Us API + scripted mediator | `apps/mobile/src/lib/api/us-local.ts` | "demo scripted mediator follows the same five steps as the real one"; sample partner name in script | **hard-flag / keep for dev**; same selection fix | TBD |
| Local Match API | `apps/mobile/src/lib/api/match-local.ts` | "Match on this device only, for development"; also gated by `matchEnabled` | **hard-flag / keep for dev** | TBD |
| Scripted fake model | `packages/ai/src/fake.ts` | "for tests and for running the apps with no API key" | **keep** for tests; verify no production server path can select it | TBD |
| Web in-memory stores | `apps/web/lib/store/memory.ts`, `apps/web/lib/content/memory.ts` | Selected when no Supabase; `lib/config.ts` refuses memory-store switch on hosted/non-local, production requires Supabase | **hard-flag / keep for local**; rename env var (see §4) | TBD |
| Dev secret / dashboard password fallback | `apps/web/lib/config.ts`, `docker-compose.yml` | Local-only, guarded by hosted-env + localhost checks; compose comments say "Never set this when deployed" | **hard-flag / keep for local** | TBD |
| Direct agent URL from app | `apps/mobile/src/lib/agent.ts` (`EXPO_PUBLIC_AGENT_URL`) | Dev calls local agent directly; signed-in builds go via backend `agent-remote.ts` | **hard-flag** direct path to dev envs only | TBD |
| Match dev verification | `packages/server/src/match/index.ts` (`devVerification`, `POST /verification/dev-complete`) | "Development only… Never in production"; placeholder for licensed provider | **hard-flag** with boot-time refusal in production; delete when layered verification lands (Q4, Phase 3) | TBD |
| Local stack script | `scripts/dev.sh`, `docker-compose.yml` | One-command local stack; preview features default on; Match default on in compose | **keep for local**; ensure defaults cannot leak into deployed env templates | TBD |

---

## 3. Dual-provider local Gemini agent

Located: `packages/ai/src/harness/{gemini.ts,agent.ts,server.ts,knowledge.ts,listen.ts}`,
started by `pnpm --filter @surrender/ai agent` (`packages/ai/package.json`) and
`scripts/dev.sh` (agent on :8787, Gemini key in `packages/ai/.env.local`, runs a free
rules path without a key). The mobile client can call it directly in dev
(`lib/agent.ts`); signed-in builds route through the backend (`lib/agent-remote.ts`).

Nuance: this is no longer pure duplication — `packages/ai/src/gateway/{gateway,registry}.ts`
already routes models by provider/price, and `models.ts` routes free coach traffic
Claude Haiku → Gemini fallback. So the kill target is the **standalone local agent server
as a separate production-shaped path**, not the Gemini adapter itself.

| Item | Path | Verdict |
|---|---|---|
| Standalone agent HTTP server | `packages/ai/src/harness/server.ts`, `listen.ts` | **delete** once gateway handlers run in server functions; until then **hard-flag** local-only (binds 127.0.0.1, secret optional locally — never deploy as-is) |
| Gemini adapter | `packages/ai/src/harness/gemini.ts` | **promote** behind AI gateway (Q3); keep for Claude-vs-Gemini eval, loser becomes fallback |
| Agent harness logic | `packages/ai/src/harness/agent.ts`, `knowledge.ts` | **promote** into gateway/server package; delete harness copy |
| Direct client→agent call | `apps/mobile/src/lib/agent.ts` | **hard-flag** dev-only, then delete; production always via backend |

---

## 4. "Surrender" naming remnants

User-facing (must go in rebrand, issue #4):

| Item | Path | Evidence |
|---|---|---|
| App name/slug/scheme/bundle id | `apps/mobile/app.json` | `"name": "Surrender"`, slug/scheme `surrender`, `app.surrender.mobile`, Face ID permission copy "Surrender uses Face ID…" |
| Web brand/copy | `apps/web/app/page.tsx` via `m.brand` (shared i18n messages), `apps/web/lib/legal.ts` | Legal comment "Who runs Surrender"; entity/officer still bracketed placeholders, draft until lawyer sign-off |
| Docs/pitch | `docs/01–11`, `docs/pitch/*` (incl. 812 KB generated `deck.html`) | Pre-decision Surrender framing throughout |

Internal (rename in rebrand PR; storage keys need migration care):

| Item | Path | Evidence |
|---|---|---|
| Package scope | `packages/ai/package.json` (`@surrender/ai`), `apps/mobile/package.json` (`@surrender/mobile`, deps `@surrender/shared`, `@surrender/ui`) | `@surrender/*` imports across apps/packages |
| Root package name | `package.json` | `"name": "surrender-app"` |
| Storage keys | `lib/auth/dev.ts` (`surrender.dev-session`), `lib/i18n.tsx` (`surrender.locale`), `preview/store.tsx` (`surrender.preview.sync.v1`) | Renaming orphans existing local data — migrate or accept reset pre-beta |
| Env var | `SURRENDER_ALLOW_MEMORY_STORE` in `apps/web/lib/config.ts`, `docker-compose.yml` | Rename to `SOVA_…` with the rebrand |

Exact totals require a local grep (search_code unavailable, see method note); the
categories above are confirmed by direct reads.

---

## 5. Stale docs contradicting code/decisions

`README.md` is already the new SOVA readme (keep). Everything seeded from the base that
predates Q1–Q8 is now a second, contradictory source of truth.

| Item | Path | Evidence | Verdict |
|---|---|---|---|
| Founding docs 01–11 | `docs/01-idea.md` … `docs/11-personalisation-and-ai-design.md` | Surrender-era; `04` phases/gates differ from PRD; `08-super-app-plan.md` says "Status: proposal, awaiting decisions… Nothing in it is built yet" — superseded by Q1–Q8 and by the seeded code | **delete or archive** under `docs/archive/` with superseded banner; PRD is source of truth |
| Implementation docs | `docs/implementation/00–09` | Pre-unification architecture/AI/backend plans; partially overtaken by gateway + PRD | **archive**; salvage anything still true into PRD |
| Pitch material | `docs/pitch/` incl. generated `deck.html` (812 KB), `deck.src.html`, `product.md` | Surrender pitch; generated artifact in git | **delete** generated deck; archive or delete rest |
| Design mockups | `design/README.md`, `design/mockups/` | Dark Surrender design; Q2 reskins to Teal & Cream | **archive** after reskin reference extracted |
| Ops docs | `docs/ops/{environments,helplines,launch-checklist}.md` | Potentially still useful; helplines need verification per PRD | **keep**, verify and update |
| New SOVA docs | `docs/prd-and-roadmap.md`, `docs/decisions.md`, `docs/parity-and-super-app-blueprint.md`, `docs/phase-0-checklist.md` | Current source of truth | **keep** |

---

## 6. Stub/fake features reachable in production routes

1. **Preview routes without production guard** (§1) — sample partner "Meera", scripted
   chat replies, sample circles/room/voice/vault/cycle data reachable by navigation/deep
   link in store builds; only mitigation today is tab sections being gated and a
   "sample data" note. **Highest priority.**
2. **Preview state syncing to server** — `preview/store.tsx` persists sample-derived
   state via `RemoteState` for signed-in users; sample data can contaminate real accounts.
3. **Match dev verification** — completable from the app (`devVerification`); Match is
   flag-gated (`EXPO_PUBLIC_MATCH_ENABLED`, server switch), but the dev-complete endpoint
   must refuse in production at boot, not by convention.
4. **Legal placeholders** — privacy/terms/grievance pages render bracketed placeholders
   and draft status until env values + lawyer sign-off (`apps/web/lib/legal.ts`). Not a
   code stub, but must not launch as-is.
5. **Scripted coach/mediator** — correctly labelled "(Development mode: …scripted.)" and
   unreachable in store builds if env is set; risk is only misconfigured non-store builds
   reaching users. Covered by §2 selection fix.

---

## 7. Suggested PR grouping (small, sequenced)

1. **PR A — Production guard for preview (safety, do first):** mount `PreviewProvider`
   and render preview routes/sections only when `previewEnabled`; route guard redirect;
   stop preview-state server sync; CI check that store config excludes preview/dev login.
2. **PR B — Delete sample surface:** `preview/us-sections.tsx`, `grow-sections.tsx`,
   `partner-chat.ts`, sample data in `content.ts`; remove gated tab sections.
3. **PR C — Promote real logic:** `rules.ts`/`rules-ui.tsx`/`cooling.ts` + date helpers
   to shared/lib/components with tests; chat-ui presentational components to `components/`;
   delete `preview/` remainder incl. `PreviewScreen`.
4. **PR D — Dev-fallback hardening:** api selection checks `devLoginAllowed`;
   `devVerification` boot refusal in production; direct agent URL dev-only.
5. **PR E — AI consolidation:** Gemini adapter + harness logic behind gateway; delete
   standalone agent server path; eval harness unchanged.
6. **PR F — Docs + naming sweep:** archive/delete stale docs and pitch deck; rebrand
   user-facing strings/app.json (with issue #4); internal scope/env/storage-key rename
   with migration note.

## Counts by verdict

Counting table rows above (grouped items, not files): **delete 12 · hard-flag 14 ·
promote 9 · keep 6**. Preview alone: 11 files → 4 delete, 5 promote ( wholly or partly),
2 hard-flag-then-delete. Top deletion candidates: `preview/content.ts` sample data
(38.6 KB), `preview/partner-chat.ts` scripted partner, `preview/us-sections.tsx`,
`preview/grow-sections.tsx`, `docs/pitch/deck.html` (812 KB generated), stale
`docs/01–11` + `docs/implementation/*` as live docs.

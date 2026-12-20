# Backend: one simple shape for the whole app

The backend is the Supabase project the app already uses (Postgres, phone login, server functions), plus one small stateless service for the coach agent. This document says what serves what, the choices behind it, and how it grows to about 1M members. The data model is in [03-data-model.md](03-data-model.md) and the privacy rules in [05-security-and-privacy.md](05-security-and-privacy.md).

## 1. The shape

```
 Phone app (Expo)                                   Supabase (one project)
 ───────────────                                    ─────────────────────────────────────────
 login (phone OTP) ─────────────────────────────►  Auth
 profile, expectations, lessons ── PostgREST ───►  Postgres  core.*   (row-level security)
 coach, check-ins, app state ──── /me ─────────►  Function  me  ──► Postgres private.*  (encrypted)
 partner space ─────────────────── /us ─────────►  Function  us  ──► Postgres shared.*
 Match ─────────────────────────── /match ──────►  Function  match ─► Postgres match.*
 coach agent ───────────────────── /me/agent ───►  Function  me  ──► Agent service (Node, Gemini)
                                                                  └► Postgres ops.ai_cache
 purchases ── RevenueCat ── webhook ────────────►  Function  billing
 reminders, reflections, Match week ── pg_cron ─►  Function  jobs ──► Expo push
```

| Part | Runs on | Holds state? |
| --- | --- | --- |
| Postgres, Auth, server functions | Supabase | Yes, all of it |
| Coach agent (`packages/ai/src/harness`) | Any container host, e.g. Cloud Run | No. The key and a warm in-memory cache only |
| Subscriptions | RevenueCat | Its own, mirrored by the `billing` webhook |
| Push | Expo push service | No |

## 2. Main choices

- **Keep Supabase, don't add a second backend.** The privacy wall (separate schemas and database roles for the coach, the mediator and Match), phone login, encryption and the tests that prove them already exist. A new API server would duplicate all of that. Managed Postgres with hosted auth and serverless functions is also the usual shape for consumer apps of this size: one database to reason about, nothing to patch, and it scales by changing the compute size.
- **Tables for what the server reasons about, one document for the rest.** Coach messages, check-ins, the partner space, Match and subscriptions have real tables because server code, jobs and the partner depend on them. Everything else the app keeps (rituals, goals, check-ups, growth notes, saved stories, gender and situation) lives in one encrypted JSON document per member, `private.app_state`. That covers every screen today without a migration per feature. When a feature needs server logic, or the partner needs to see it, it graduates to its own table.
- **Personalisation on the profile.** Gender, situation and children are copied from the document to `core.profiles` (`gender`, `situation`, `has_kids`) on every save, so the agent gateway, jobs and later Match can read them without opening the document.
- **The agent stays its own service, behind the backend.** The harness is a stateless Node server that already works. In production the app calls `/me/agent/:task`; the `me` function verifies the login, builds the member profile from the database (the app can't spoof it), counts the call, serves questions and stories from a shared Postgres cache, and calls the agent with a shared secret. On any failure it answers `{ fallback: true }` and the app uses its on-device rules, as it does in development.
- **Optimistic saves, no sync engine.** Each document save names the version it started from. A stale phone gets `409` with the newer copy, lays its unsent changes over it and saves again. One person is behind every document, so this is enough. No CRDTs or realtime channels.

## 3. What serves each part of the app

| App area | Endpoint or table | Notes |
| --- | --- | --- |
| Login | Supabase Auth, phone OTP | SMS provider set in the Supabase dashboard |
| Profile, expectations, language, reminders | `core.profiles`, `core.expectation_answers` | Read and written by the app directly, row-level security |
| Lessons | `core.lessons` | Public when published |
| Coach chat (Claude, with memory) | `POST /me/coach` (streamed) | Daily limit, safety, encrypted |
| Coach agent (Gemini: replies, questions, stories) | `POST /me/agent/reply`, `/questions`, `/story` | New. Limit `AGENT_DAILY_CALLS`, shared cache |
| Check-ins, lesson progress, reflections, memory, safety notes | `/me/checkins`, `/me/lessons/:id/progress`, `/me/reflections`, `/me/memory`, `/me/safety-notes` | Encrypted |
| Everything else the app keeps (Today, Grow, check-ups, growth, untangle, rituals, goals, saved stories, gender, situation) | `GET` and `PUT /me/state` | New. One encrypted document, at most 256 KB |
| Export and account deletion | `GET /me/export` (now with the state document), `account` function | Need a login from the last ten minutes |
| Partner space | `us` function | Mediator role, can't read private data |
| Match | `match` and `verification` functions | Off until `MATCH_ENABLED=true` |
| Subscriptions | RevenueCat, `billing` webhook | |
| Reminders, memory, reflections, Match week | `jobs`, scheduled by `pg_cron` | |

## 4. Growing to 1M members

Working figures: 1M members, 15% active on a given day (150k), about 30 requests each a day, so roughly 4.5M requests a day: about 50 a second on average and 250 at the evening peak. Almost all are single-row reads and writes by primary key.

| Stage | Database | Other |
| --- | --- | --- |
| Launch to ~50k members | Supabase Pro, small compute | One agent instance (minimum 1, so replies are warm) |
| ~50k to ~300k | Larger compute; read replica for lessons and content if reads grow | Agent autoscaling on CPU |
| ~300k to 1M | XL-class compute; keep 90 days of coach messages hot and archive older months | Agent 2 to 10 instances; CDN in front of public content |

What keeps it working at that size:

- **Connections.** Functions use the transaction pooler (Supavisor) with at most 3 connections each and no prepared statements, which is already how `_shared/setup.ts` connects.
- **Bounded work per member.** Coach messages and agent calls have daily limits; the state document is capped at 256 KB (a heavy member today is about 40 KB), so 1M members is at most tens of GB.
- **AI cost.** About $0.20 a month per active member for the agent (see [08-coach-agent-harness.md](08-coach-agent-harness.md)), less as the shared cache fills: questions and stories are shared between members with the same profile pattern.
- **Nothing in-process that must be shared.** Functions and the agent hold no state that another instance needs; limits and the cache are in Postgres.

## 5. Setting it up

1. Apply migrations: `pnpm exec supabase db push` (production) or `pnpm db:reset` (local).
2. Function secrets: `supabase secrets set --env-file <file>` with the values listed in `supabase/functions/.env.example`. Generate `MESSAGE_KEYS` and `AGENT_SECRET` fresh for each environment; never commit them.
3. Deploy functions: `pnpm exec supabase functions deploy`.
4. Deploy the agent as a container running `pnpm --filter @surrender/ai agent`, with `GEMINI_API_KEY` and `AGENT_SECRET` from the host's secret manager. Set the `me` function's `AGENT_URL` to its address. Without `AGENT_URL` the app keeps using its on-device rules.
5. Schedule jobs as in [supabase/README.md](../../supabase/README.md#scheduling-the-jobs).

Locally, `pnpm db:start`, then `supabase functions serve --env-file supabase/functions/.env` and `pnpm --filter @surrender/ai agent`.

## 6. Not done yet

- Done: the agent service rejects any call without `authorization: Bearer <AGENT_SECRET>` whenever `AGENT_SECRET` is set (`packages/ai/src/harness/server.ts`).
- Done: in Supabase builds the app's agent client (`apps/mobile/src/lib/agent.ts`) calls the backend with `agentViaServer`; development still calls the agent directly on :8787.
- Product analytics and crash reporting (for example PostHog and Sentry) are left to hosted tools; none is wired in.
- Photo uploads for Match will use Supabase Storage with a private bucket when that feature needs them.

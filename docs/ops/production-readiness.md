# Production readiness (issue #10)

How a deployed SOVA proves it is configured, how it is observed, and how it is
recovered. Environment layout and secret ownership are in
[environments.md](environments.md); hosted Auth settings in
[auth-hardening.md](auth-hardening.md).

## Fail-closed configuration

A function that boots with the wrong settings is worse than one that refuses to
boot, so every layer validates at start-up when `SOVA_ENV` is `staging` or
`production` (set by the deploy workflow):

- **Server functions** (`packages/server/src/config.ts`): every required secret
  must be present — Supabase URL/keys, the three service-role database URLs,
  `MESSAGE_KEYS`, `OTP_HASH_PEPPER`, `BILLING_WEBHOOK_SECRET`, `JOB_SECRET`,
  `SITE_URL`. URLs must be https, webhook/job/pepper secrets at least 16
  characters, and every numeric cap/limit must parse as a number in range (a
  `NaN` cap would silently disable the guard it configures). The AI gateway
  additionally refuses to start deployed without `ANTHROPIC_API_KEY`, and
  production with `MATCH_ENABLED=true` requires `VERIFICATION_WEBHOOK_SECRET`.
- **Website** (`apps/web/lib/config.ts`): production requires Supabase, a
  16+ character `SITE_SECRET`, and a 16+ character dashboard password with a
  TOTP secret; the in-memory store switch is refused on any hosted platform.
- **Mobile builds** (`apps/mobile/app.config.js`): staging/production EAS
  builds refuse to build without the Supabase URL/anon key and site URL, so a
  store build can never fall back to the development login. Bundle/package id
  is `app.sova.mobile`, scheme `sova`, slug `sova` (`apps/mobile/app.json`);
  EAS profiles `development` / `preview` / `staging` / `production` set
  `EXPO_PUBLIC_APP_ENV` to match (`apps/mobile/eas.json`).

Env examples are the checklist: `supabase/functions/.env.example`,
`apps/web/.env.example`, `apps/mobile/.env.example`, `packages/ai/.env.example`.
RevenueCat is configured by webhook secret server-side
(`BILLING_WEBHOOK_SECRET`) and public SDK keys in EAS
(`EXPO_PUBLIC_REVENUECAT_*`); purchases stay hidden until `paywall_enabled`.

## Health and readiness

`GET /functions/v1/health` is unauthenticated and returns only
`{status, environment, checks:{config, database}}` — 200 when the function
booted with valid config and the database answers a `select 1` within 3s, 503
otherwise, never with error detail. Point uptime checks at it per environment;
the deploy workflow's existing 401 check on `/functions/v1/me` remains the
auth-wiring proof. A 503 after a deploy means config or database, in that
order: check function secrets first, then the service-role logins
(`supabase/README.md`).

## Logging and error reporting

Server logs are structured JSON lines (`packages/server/src/log.ts`): event,
timestamp, ids, counts and timings — never message content, prompts or error
messages. AI usage records carry model/route/token/cost fields only. Crash
reporting is Sentry, off unless `SENTRY_DSN` (server) /
`EXPO_PUBLIC_SENTRY_DSN` (mobile) is set; the server reporter strips the error
message, request and extras before sending (`supabase/functions/_shared/sentry.ts`),
so a report carries error type, stack, event tag and log fields only. Product
analytics (PostHog) is likewise opt-in by key and must never receive message
content — telemetry-privacy tests pin this.

## Deploy, rollback, backup

- **Deploy:** staging on every push to `main` after CI; production from a
  version tag on a CI-green `main` commit with reviewer approval
  ([environments.md](environments.md)). Migrations only move forward
  (`supabase db push`); functions deploy with `--use-api`; the website deploys
  to Vercel in the same run. Deploy order matters when a release adds an edge
  function the app depends on (as `auth` did): functions first, app build after.
- **Rollback:** code rolls back by redeploying the previous tag/commit —
  functions and website are stateless. The database does not roll back:
  a bad migration is fixed by a new forward migration, never by editing an
  applied one. Feature flags (`us_enabled`, `match_enabled`,
  `paywall_enabled` in `core.feature_flags`) are the fastest kill switch for
  gated surfaces; `MATCH_ENABLED=false` is the extra Match kill switch.
- **Backup:** production Supabase (Pro plan, Mumbai) provides daily backups and
  point-in-time recovery per plan; verify the retention setting in the
  dashboard after project creation and before beta, and rehearse a restore
  into a scratch project once — an untested backup is a hope, not a backup.
  Storage objects and Auth users are part of the same project backup story;
  secrets are not: keep function secrets and GitHub environment secrets in the
  founder password manager so a project rebuild can re-enter them.
- **Incident basics:** health 503 → secrets, then DB logins, then Supabase
  status. AI spend spike → caps already fail closed; lower
  `AI_GLOBAL_DAILY_USD` and redeploy functions. Suspected secret leak →
  rotate the secret, then treat data exposure per the grievance/DPDP process;
  the seeded-history gitleaks finding (below) is the standing example.

## Remaining manual items (founder)

These cannot be done from the repo; each unblocks the item named:

1. **Workflow renames** — apply the prepared patch to
   `.github/workflows/ci.yml`, `ai-eval-compare.yml`, `deploy.yml`
   (`@surrender/*` → `@sova/*`, `SURRENDER_ENV` → `SOVA_ENV`). Until then the
   deploy and AI-eval workflows reference dead package names and CI's server
   DB step silently matches no projects.
2. **Hosted Supabase** — create staging/production projects (Mumbai), mirror
   Auth rate limits/expiry from `supabase/config.toml`, set function secrets
   incl. a per-environment `OTP_HASH_PEPPER`, create service-role logins and
   jobs (`supabase/README.md`), verify backup retention, rehearse one restore.
3. **API keys for the provider eval** — `ANTHROPIC_API_KEY` (and
   `GEMINI_API_KEY`) as repository secrets, then run the eval comparison and
   record the Q3 provider decision. CI's AI-eval job skips until then.
4. **Gitleaks finding in seeded history** — owner-accepted deferral from
   20 Dec 2026: establish whether it is a live secret, rotate/revoke if so,
   and purge history before public launch. The repo is public; treat anything
   ever committed as exposed.
5. **Store/EAS/RevenueCat identities** — new `app.sova.mobile` bundle/package
   and `sova://` scheme need fresh store listings, EAS project linkage, push
   credentials (APNs/FCM) and RevenueCat app config before a store build.
6. **Legal/grievance** — company registration, grievance officer, lawyer
   review, then `LEGAL_*`/`GRIEVANCE_*`/`LEGAL_TEXT_APPROVED` on the site
   ([launch-checklist.md](launch-checklist.md)); counsellor review of fixed
   crisis responses and Hinglish consent copy.

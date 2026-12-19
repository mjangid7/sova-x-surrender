# Environments and deploys

Three environments, each with its own keys. Nothing reaches staging or production from a laptop.

| Environment | Supabase project | Deployed by | App build |
| --- | --- | --- | --- |
| Local | `supabase start` on your machine | You | Expo development client, development login (code 123456) |
| Staging | `surrender-staging`, Mumbai (`ap-south-1`) | Every push to `main`, after CI passes | EAS `staging` profile and update channel |
| Production | `surrender-production`, Mumbai (`ap-south-1`), Pro plan | A version tag such as `v1.4.0` on a commit on `main` that passed CI, after a reviewer approves | EAS `production` profile and update channel |

The workflow is [`.github/workflows/deploy.yml`](../../.github/workflows/deploy.yml). For each environment it:

1. prints the migrations it will apply, then applies them (`supabase db push`; migrations only move forward),
2. deploys every server function (`supabase functions deploy --use-api`), and
3. checks that `/functions/v1/me` answers 401 without a login, which shows the function started with its settings and still checks tokens.

Until an environment has its Supabase secrets, a staging deploy is skipped with a notice and a production deploy fails.

## Releasing to production

```sh
git checkout main && git pull
git tag v1.4.0 && git push origin v1.4.0
```

The run waits for a reviewer on the `production` environment, then deploys. A manual run from the Actions tab ("Deploy", environment `production`) does the same for the commit it is run on, and is refused for a commit that is not on `main` or has not passed CI.

## What each environment holds

**GitHub environment secrets** (Settings → Environments → `staging` or `production`). They let the workflow deploy:

| Secret | Where it comes from |
| --- | --- |
| `SUPABASE_ACCESS_TOKEN` | supabase.com → Account → Access tokens |
| `SUPABASE_PROJECT_REF` | The project's id: the part before `.supabase.co` in its URL |
| `SUPABASE_DB_PASSWORD` | Set when the project is created (Project settings → Database to reset it) |

**Server function secrets**, set once per project in the Supabase dashboard (Edge Functions → Secrets). Never in this repository or in GitHub. The full list, with what each one does, is in [`supabase/functions/.env.example`](../../supabase/functions/.env.example). The deploy workflow sets `SURRENDER_ENV` on each project, and with it set a function missing a required setting refuses to start, so the first deploy fails its health check until these are in.

**One-time database set-up**, run in each project's SQL editor after the first deploy has applied the migrations: give the service roles their logins and schedule the jobs, as described in [`supabase/README.md`](../../supabase/README.md).

## The website

The same deploy run then deploys the website (`apps/web`, with the app's web build at `/app`) to Vercel, one Vercel project per environment, and checks that `/`, `/privacy`, `/terms` and `/grievance` answer 200. Until an environment has the Vercel secrets below, a staging website deploy is skipped with a notice and a production one fails.

**GitHub environment secrets:** `VERCEL_TOKEN`, `VERCEL_ORG_ID` and `VERCEL_PROJECT_ID` (that environment's Vercel project).

**GitHub environment variables** (public, so not secrets): `SITE_URL`, `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY`. The workflow builds the app inside the site with `EXPO_PUBLIC_APP_ENV` set to the environment and preview features off, so the site's `/app` never falls back to the development login.

**Vercel project settings:** Root Directory `apps/web` (its `vercel.json` sets the monorepo install and build commands), and the site's server settings from [`apps/web/.env.example`](../../apps/web/.env.example): `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SITE_SECRET`, `SITE_URL`, `DASHBOARD_PASSWORD`, `DASHBOARD_TOTP_SECRET`, and the `LEGAL_*` and `GRIEVANCE_*` values. Never set `SURRENDER_ALLOW_MEMORY_STORE` there: the site refuses to start with it on a deployed host.

## Billing

The couple plan is sold through RevenueCat with Google Play Billing (which takes UPI) and, later, the App Store. In RevenueCat: entitlements `couple` and `match`; offerings `couple` and `match`, each with a quarterly (`THREE_MONTH`) and a yearly (`ANNUAL`) package; store product ids that contain `couple` or `match`. Point RevenueCat's webhook at `/functions/v1/billing` with the `BILLING_WEBHOOK_SECRET` as its Authorization header. The app reads RevenueCat's public SDK keys from `EXPO_PUBLIC_REVENUECAT_ANDROID_KEY` and `EXPO_PUBLIC_REVENUECAT_IOS_KEY` in each EAS environment. The SDK has native code, so purchases work only in EAS builds, not Expo Go.

## AI costs

Free members' coach replies and check-ins use the `coach.free` route (Claude Haiku 5.5, then Gemini if Claude is down), with 5 coach messages a day (`COACH_DAILY_LIMIT`). Couples on the plan use the conversation model in `packages/ai/src/models.ts` with 60 a day (`COACH_PLAN_DAILY_LIMIT`). Change either route without a release with `AI_ROUTES`.

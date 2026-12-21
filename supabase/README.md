# Database

Migrations in `migrations/` are applied in order, the same way in every environment. They only move forward: a mistake is fixed by a new migration, never by editing an old one.

## The privacy wall

| Schema | Holds | Who can read a row |
| --- | --- | --- |
| `core` | Profiles, expectations, lessons, subscriptions, waitlist, consent ledger | The member it belongs to. Published lessons are public. The waitlist is server-only |
| `private` | Coach threads and messages, check-ins, coach memory, lesson progress, reflections, safety notes | Only the owning member, and the coach service acting for them |
| `shared` | Spaces, invites, topics and messages, agreements, appreciation, weekly check-ins | Only the two members of that space, and the mediator service acting for one of them |
| `ops` | Usage counters, safety events, audit log | Server only, through narrow functions |

Two database roles keep the coach and the mediator apart:

| Role | Rights | Used by |
| --- | --- | --- |
| `coach_service` | `core` (its member only) and `private` | The coach, check-in, memory and reflection functions |
| `mediator_service` | `core` (names only) and `shared`, plus one function, `private.leave_safety_note`, that records a fixed category for a member at risk | The mediator, invite and agreement functions |

Consent (`core.consent_ledger`) is append-only and default-off: the member reads their own history and `core.consent_current`; no service role has direct table access. Decisions are recorded through `core.record_consent`, pinned to the acting member, from `me` (settings/onboarding), `us` (compare) and `match` (family link); `core.has_consent` returns one boolean for enforcement.

Entitlements (`core.entitlements`) are the source of truth for paid plans (plus/couple/match), synced by trigger from `core.subscriptions`, which only the billing webhook writes. Members read only their own rows (no transaction id, no writes — grants cannot be forged); a partner is entitled by a couple purchase without reading the purchaser's row. Launch flags (`core.feature_flags`: `us_enabled`, `match_enabled`, `paywall_enabled`) default off, are readable by members, and are flipped only by operations (service role). See `docs/entitlements-and-flags.md`.

Server functions verify the member's login token, connect as one of these roles, and set `request.jwt.claims` for the transaction, so the same row-level policies apply. `core.acting_member()` reads it.

The roles are created without login. In each environment, give them a login once, with a password kept in the server functions' secret store and never in this repository:

```sql
alter role coach_service login password '<from the secret store>';
alter role mediator_service login password '<from the secret store>';
```

## Tests

`tests/` holds pgTAP tests. Every table has a test that another member cannot read it, and `04_privacy_wall.test.sql` plants a unique phrase in one member's private data and fails if their partner, or the mediator, can find it in anything they can read. Test data must not collide with `seed.sql`.

```sh
pnpm db:start && pnpm db:test
```

## Server functions

`functions/` holds thin Deno entry points. The logic is in `packages/server`, which is tested on Node against a real database (`pnpm --filter @sova/server test` with `TEST_DATABASE_URL` set to a superuser connection).

| Function | Connects as | Does |
| --- | --- | --- |
| `me` | `coach_service` | Coach messages (streamed), conversation history, daily check-ins, lesson progress, reflections, the app's encrypted state document (`/me/state`), the coach agent gateway (`/me/agent/*`), consent ledger (`/me/consent`), entitlements and flags (`/me/entitlements`), export |
| `us` | `mediator_service` | Off until the `us_enabled` flag is flipped on. The shared space: invitations, comparing expectations, mediated topics (streamed), agreements, appreciation notes and the weekly check-in. Lint-blocked from importing anything private |
| `jobs` | `coach_service` | Memory updates, check-in, agreement review and weekly check-in reminders, and monthly reflections, called by the scheduler with `x-job-secret` |
| `account` | service role | Account deletion in one step. Never reads content |
| `match` | `match_service` | Release 3, off until `MATCH_ENABLED=true` and the `match_enabled` flag is on: profile, ID verification, weekly suggestions, guided first conversations, family sharing, report and block. Lint-blocked like `us`; the role cannot read private or shared data |
| `verification` | service role | The ID provider's webhook, authorised by `VERIFICATION_WEBHOOK_SECRET`. Records verified or failed, never the document |
| `auth` | service role | Hardened phone OTP send/verify: per-number/device caps, cooldown, lockout (ops.otp_*), then Supabase Auth issues the session |
| `billing` | service role | RevenueCat's webhook, authorised by `BILLING_WEBHOOK_SECRET`. Writes subscriptions through two narrow functions; a trigger mirrors them into `core.entitlements` |

Set the RevenueCat webhook URL to `https://<project-ref>.supabase.co/functions/v1/billing` with the Authorization header value `BILLING_WEBHOOK_SECRET`, and configure the app so that RevenueCat's app user id is the member's id. The couple plan follows its purchaser: it covers whichever active space the purchaser is in.

Message bodies, check-ins, lesson answers and reflections are encrypted with `MESSAGE_KEYS` before they are stored. Settings are listed in `functions/.env.example`. Without `ANTHROPIC_API_KEY`, local functions use a scripted model.

```sh
supabase functions serve --env-file supabase/functions/.env
```

### Scheduling the jobs

Run once per environment, after storing the project URL and the job secret in Vault. It needs the `pg_cron` and `pg_net` extensions, which every Supabase project has.

```sql
select vault.create_secret('https://<project-ref>.supabase.co', 'project_url');
select vault.create_secret('<JOB_SECRET>', 'job_secret');

create or replace function ops.call_job(name text) returns void language sql security definer as $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'project_url') || '/functions/v1/jobs/' || name,
    headers := jsonb_build_object(
      'content-type', 'application/json',
      'x-job-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'job_secret')),
    timeout_milliseconds := 120000);
$$;

select cron.schedule('memory', '*/10 * * * *', $$select ops.call_job('memory')$$);
select cron.schedule('reminders', '*/15 * * * *', $$select ops.call_job('reminders')$$);
-- Daily at 03:30 IST: submits last month's reflections on the first run of a month, collects them after.
-- Mondays at 08:00 IST, once Match is on: opens cities and makes the week's suggestions.
select cron.schedule('match-weekly', '30 2 * * 1', $$select ops.call_job('match-weekly')$$);
select cron.schedule('reflections', '0 22 * * *', $$select ops.call_job('reflections')$$);
```

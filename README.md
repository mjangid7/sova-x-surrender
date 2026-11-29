# Surrender

Surrender is a daily relationship app for Indian adults. It helps one person become a good partner (Me), helps a couple run their life together (Us), and later helps singles find a compatible partner (Match). It is built on five foundations: understanding, compatibility, accountability, respect and responsibility.

The name is a working title and is under review.

## What is in the repository

This is a pnpm and Turborepo monorepo in TypeScript, laid out as the [engineering plan](docs/implementation/06-engineering-and-delivery.md) describes. It currently holds milestone 1 (scaffold, checks, base data model) and milestone 2 (the waitlist website).

| Path | What it is |
| --- | --- |
| `apps/mobile` | The Expo app for Android and iOS: phone login and all of Me (onboarding, expectations, Today, check-in, coach, the ten principles, privacy settings). Us is a placeholder tab |
| `apps/web` | The waitlist website: landing page with rotating headlines, expectations quiz, shareable result, waitlist, partner invite and the founder's Gate 1 dashboard |
| `packages/ai` | The only code that talks to Claude: the coach, the safety check, memory updates, fixed responses, and the evaluation set |
| `packages/server` | The server functions' logic: the private coach, check-ins, lessons, export, account deletion and background jobs |
| `packages/shared` | Zod schemas and types shared by the app, website and backend |
| `packages/ui` | Design tokens taken from the mockups |
| `supabase/migrations` | SQL migrations: the four schemas, every table in the data model, row-level security, and the coach and mediator database roles. See [supabase/README.md](supabase/README.md) |
| `supabase/tests` | pgTAP tests proving each table refuses the wrong reader, and the leak test for the privacy wall |
| `docs` | Founding documents and the [implementation plan](docs/implementation/00-overview.md) |
| `design` | UI mockups, see [design/README.md](design/README.md) |

Server functions and the AI package follow with the features that use them.

## Running it locally

You need Node 22 (see `.nvmrc`), pnpm 10 (`corepack enable` gives you the pinned version), and Docker for the local database.

```sh
pnpm install

# Website at http://localhost:3000
pnpm --filter @surrender/web dev

# Checks, the same ones CI runs
pnpm typecheck
pnpm lint
pnpm test
pnpm build
```

### Everything at once

```sh
pnpm stack            # Supabase, server functions, coach agent and Expo, in one terminal
pnpm stack --offline  # same, but the app keeps its data on the phone (development login)
```

It starts Docker if needed, the local Supabase, every server function (on Node, port 54320), the coach agent (port 8787, Gemini key from `packages/ai/.env.local`) and Expo with a fresh cache (port 8081, fast refresh on), keeps the Mac awake, and stops all of it on Ctrl+C. Log in with 98000 00001 and code `123456`. See `scripts/dev.sh --help`.

### The website

With no environment variables set, the website keeps its data in memory, so it runs with no accounts at all. The founder dashboard is at http://localhost:3000/dashboard, with the password `founder` in development. To use a real database, copy `apps/web/.env.example` to `apps/web/.env.local` and fill it in. For the local Supabase started below, `pnpm exec supabase status` prints the URL and service role key.

All interface text lives in `packages/shared/src/i18n/` in English and Hinglish. A test fails if the two files have different keys or placeholders.

### The mobile app

```sh
pnpm --filter @surrender/mobile start   # then press a for Android, i for iOS, w for web
```

With no environment variables set, the app uses a development login: any Indian mobile number, with code `123456`. To log in against the local Supabase instead, copy `apps/mobile/.env.example` to `apps/mobile/.env.local` and set the URL and anon key from `pnpm exec supabase status`. Locally, the numbers 98000 00001 and 98000 00002 log in with code `123456` and no SMS is sent. Store builds use Expo Application Services (`eas.json`), which needs an Expo account.

Me is complete in the app: onboarding (four screens, under-18s refused, ending on the privacy promise), the expectations profile, Today, the daily check-in, the private coach with streamed replies, the ten principles, monthly reflections, and settings with reminders, what the coach remembers, export, account deletion and an optional app lock. In development mode all of this runs on the device with a scripted coach. Against Supabase, core tables are read directly and everything private goes through the `me` function. Push reminders need an EAS project id in `app.json` (`extra.eas.projectId`).

#### The app on the web

The same app runs in a browser, served by the website at `/app` (for example `https://<site>/app`). `pnpm turbo run build` builds the app for the web first and copies it into the website (`apps/web/scripts/copy-app.mjs`), so deploying the website deploys the web app with it. Set `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` (and `EXPO_PUBLIC_MATCH_ENABLED` when Match opens) in the website's build environment; without them the web app uses the development login. A partner's invitation page offers "continue in your browser" as well as opening the phone app.

In a browser: there are no push notifications or reminders, no app lock, sharing an invitation copies the link instead of opening the share sheet, and data export downloads a file. Everything else (login, Me, Us, Match) works the same.

#### The super app preview

Every feature in the [super app plan](docs/08-super-app-plan.md) is in the app as UI with sample data and no backend: rituals and a streak heatmap, daily wisdom and the nightly review on Today; coach tools such as second opinion, calm down and help me reply on Coach; paths, feelings, the 21-day goal, the love profile, visits left and cycle care on Grow; and the daily question, circles, the cooling-off step in topics, in-person and voice sessions, play, little things and more on Us. Screens are marked "Preview · sample data", and the sample data lives only on the device (`apps/mobile/src/preview`).

#### The redesign

The app is dark, visual and voice-first:

- **Coach has three parts.** Learn has 36 illustrated stories in six tracks (talk, money, family, home, intimacy and trust). Each story ends with a lesson on what was really going on, and a "practise it out loud" drill. Talk is the private coach chat, and Practise holds the coach tools and drills.
- **Every free-text answer has a microphone.** The browser listens in English, Hindi or Hinglish (`apps/mobile/src/lib/voice.ts`). On native apps the keyboard's own microphone is used.
- **Questions are real moments.** The love profile asks scenario, this-or-that and scale questions and shows a radar against your partner. The expectations quiz opens each area with a scenario and gives three distinct answers.
- **Pictures over paragraphs.** Shared parts such as rings, the temperature dial, the radar and story scenes are in `apps/mobile/src/components/kit.tsx`. Story content is in `apps/mobile/src/learn`.

The preview is on in development mode (no Supabase) and off when Supabase is configured. `EXPO_PUBLIC_PREVIEW_FEATURES=true` turns it on with Supabase, and `false` turns it off everywhere.

#### Running it in Docker

To try the website and the web app without installing Node, build and run them in Docker:

```sh
docker compose up --build        # then open http://localhost:3000/app
WEB_PORT=3001 docker compose up --build   # if port 3000 is taken
```

This runs the production build. With no Supabase values it uses the in-memory store and the development login (any Indian mobile number, code `123456`); the founder dashboard password is `founder`. Data is lost when the container stops. To point it at the local Supabase, set `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in your shell or a `.env` file next to `docker-compose.yml` before building. Inside the container the local Supabase is at `http://host.docker.internal:54321`, not `127.0.0.1`, for the website's `SUPABASE_URL`. `SURRENDER_ALLOW_MEMORY_STORE` is set in the compose file for local testing only and must never be set when deployed.

### The AI package and its evaluation

Nothing outside `packages/ai` imports the Claude SDK. Unit tests use a scripted fake model, so they need no key. To run the evaluation set against Claude:

```sh
ANTHROPIC_API_KEY=... pnpm --filter @surrender/ai eval              # option A, Claude Opus 5.5
ANTHROPIC_API_KEY=... pnpm --filter @surrender/ai eval --option B   # Claude Sonnet 5.5
ANTHROPIC_API_KEY=... pnpm --filter @surrender/ai eval --grade      # add rubric grading
```

It runs 15 coaching scenarios twice each (as a woman and as a man) and 40 safety messages, and fails if any must-flag message is missed. In CI it runs on every change under `packages/ai/` once an `ANTHROPIC_API_KEY` repository secret is added.

### Server functions

The `me`, `jobs` and `account` functions live in `supabase/functions`, with their logic in `packages/server`. The coach and its background jobs connect as `coach_service`, which cannot read anything shared with a partner. See [supabase/README.md](supabase/README.md#server-functions) for settings, local serving and the job schedule.

```sh
pnpm db:start
TEST_DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:54322/postgres pnpm --filter @surrender/server test
```

### Local database

The Supabase command-line tool is a dev dependency, so no global install is needed. It runs Postgres and the rest of Supabase in Docker.

```sh
pnpm db:start   # start local Supabase, apply migrations and seed data
pnpm db:test    # run the pgTAP access-rule tests
pnpm db:reset   # rebuild the database from migrations and supabase/seed.sql
pnpm exec supabase stop
```

Studio is at http://localhost:54323 once the database is running.

### Changing the database

Every schema change is a new file in `supabase/migrations`, created with `pnpm exec supabase migration new <name>`. Migrations only move forward: fix a mistake with a new migration, never by editing an old one. Every new table needs row-level security switched on and a pgTAP test showing that another member cannot read it. A test in `supabase/tests/00_schemas.test.sql` fails if any table in our schemas has row-level security off.

## Continuous integration

Every pull request and every push to `main` runs [.github/workflows/ci.yml](.github/workflows/ci.yml):

- Type checks, ESLint and Prettier, Vitest unit tests, and the website build
- The pgTAP access-rule tests against a fresh local Supabase database, then the server functions' tests against the same database, and a Deno type check of the function entry points
- A secret scan with gitleaks

Staging and production Supabase projects, and automatic deploys to staging, are set up once those projects exist in the Mumbai region.

## Founding documents

| Document | Covers |
| --- | --- |
| [Idea](docs/01-idea.md) | The problem, the three modes, the five foundations, a day in the app, risks and decisions |
| [Business model](docs/02-business-model.md) | Free and paid features, the couple plan, costs, unit economics, competitors, budget plan |
| [Principles and curriculum](docs/03-principles-and-curriculum.md) | The ten principles and the expectations profile |
| [Product scope and roadmap](docs/04-product-scope-and-roadmap.md) | Four phases with gates, features by mode, product rules |
| [Launch and validation](docs/05-launch-and-validation.md) | Interview plan, waitlist test, pitch lines, channels, when Match opens |
| [Trust, safety and legal](docs/06-trust-safety-and-legal.md) | Safety commitments, privacy between partners, unsafe mediation, legal checklist |
| [AI coach framework](docs/07-ai-coach-framework.md) | The private coach, the daily check-in, the mediator in Us, voice, memory, quality checks |
| [Super app plan](docs/08-super-app-plan.md) | Proposal: the 27-app research mapped against the app, tabs, AI roles, privacy, phased roadmap, open decisions |

Rupee figures, targets and gate thresholds are planning assumptions. Competitor, helpline and legal details are unverified and must be checked before use.

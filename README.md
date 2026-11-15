# Surrender

Surrender is a daily relationship app for Indian adults. It helps one person become a good partner (Me), helps a couple run their life together (Us), and later helps singles find a compatible partner (Match). It is built on five foundations: understanding, compatibility, accountability, respect and responsibility.

The name is a working title and is under review.

## What is in the repository

This is a pnpm and Turborepo monorepo in TypeScript, laid out as the [engineering plan](docs/implementation/06-engineering-and-delivery.md) describes. It currently holds milestone 1: the scaffold, the automated checks and the base data model.

| Path | What it is |
| --- | --- |
| `apps/web` | Next.js website skeleton. The waitlist and quiz come in week 2 |
| `packages/shared` | Zod schemas and types shared by the app, website and backend |
| `packages/ui` | Design tokens taken from the mockups |
| `supabase/migrations` | SQL migrations. The four schemas (`core`, `private`, `shared`, `ops`) and the `core` tables |
| `supabase/tests` | pgTAP tests proving each table refuses the wrong reader |
| `docs` | Founding documents and the [implementation plan](docs/implementation/00-overview.md) |
| `design` | UI mockups, see [design/README.md](design/README.md) |

The Expo mobile app (`apps/mobile`) arrives with the app shell in week 3. The `private` and `shared` tables, the separate database roles for the coach and mediator, and the leak tests arrive with the privacy-wall spike in week 5. Server functions and the AI package follow with the features that use them.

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
- The pgTAP access-rule tests against a fresh local Supabase database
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

Rupee figures, targets and gate thresholds are planning assumptions. Competitor, helpline and legal details are unverified and must be checked before use.

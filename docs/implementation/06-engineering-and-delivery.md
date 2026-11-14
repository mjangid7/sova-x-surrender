# Engineering and delivery

All code lives in one repository, every change passes the same automated checks, and the build follows a week-by-week plan with a release at week 17 and another at week 27.

## Repository layout

```
surrender-app/
  apps/
    mobile/        Expo app for Android and iOS
    web/           Next.js waitlist site
  supabase/
    migrations/    SQL schema changes, applied in order
    functions/     server functions: coach, mediator, safety, invites, billing, jobs
    tests/         access-rule tests and leak tests
  packages/
    ai/            prompts, the AI module, evaluation scenarios
    shared/        types and validation used by app and backend
    ui/            design tokens and shared components
  docs/            founding documents and this plan
  design/          mockups
```

## Tools

| Purpose | Tool |
| --- | --- |
| Workspace | pnpm workspaces with Turborepo |
| Language | TypeScript in strict mode |
| Code style | ESLint and Prettier |
| Input validation | Zod, with schemas shared between app and backend |
| Unit tests | Vitest |
| Database rule tests | pgTAP, run against a local database |
| App end-to-end tests | Maestro |
| App builds and store submission | Expo Application Services |
| Automation | GitHub Actions |

## Week-by-week plan

| Week | Work | Result |
| --- | --- | --- |
| 1 | Monorepo, automated checks, three Supabase environments, website skeleton, design tokens from the mockups | A change can go from laptop to staging automatically |
| 2 | Quiz, waitlist, partner invite, founder dashboard | The website is live and measuring |
| 3 | Spike: phone login by SMS on real phones. App shell and navigation | Login works on Android and iOS |
| 4 | Spike: coach prototype and evaluation harness with 15 scenarios | We can score a prompt change |
| 5 | Spike: the privacy wall, with schemas, roles, access tests and one leak test | The wall is proven before any feature depends on it |
| 6 | Interview synthesis, Gate 1 review, Me specification finalised, safety responses drafted with the counsellor | A go or no-go decision |
| 7 | Onboarding, profiles, consent | A member can join |
| 8 | Expectations profile | Seven areas, resumable and editable |
| 9 | Coach: chat screen with streaming, coach function, daily limit | A member can talk to the coach |
| 10 | Coach: safety check, fixed responses, memory | The coach is safe and remembers |
| 11 | Daily check-in, reminders, push notifications | The daily habit exists |
| 12 | Ten principles: content model, lesson screens, first five modules | Half the curriculum |
| 13 | Remaining modules, progress reflection, privacy controls | Me is feature complete |
| 14 | Offline behaviour, accessibility, speed, full evaluation across model options, security review | Ready for testers |
| 15 | Closed beta with 50 waitlist members | Real usage and feedback |
| 16 | Beta fixes, store listings, submission | In store review |
| 17 | Store review and public release of Me | Release 1 |
| 18 to 19 | Shared spaces, invitations, partner joining | A couple can connect |
| 20 to 21 | Compare expectations, topics, realtime sync | A couple can open a topic |
| 22 to 23 | Mediator: steps, turn-taking, safety in Us, unsafe mediation | A mediated conversation works end to end |
| 24 | Agreements, reviews, follow-up reminders | Agreements are kept and checked |
| 25 | Appreciation notes, weekly check-in | The weekly rhythm exists |
| 26 | Couple plan billing and free limits | Us can earn |
| 27 | Beta, fixes and release of Us | Release 2 |

Weeks 3 to 5 are deliberately spent on the three riskiest technical pieces while validation runs. If Gate 1 fails, that work is still usable under a changed pitch.

## How changes are made

1. Work happens on a short-lived branch and merges through a pull request, even with one developer.
2. Every pull request runs: type checks, lint, unit tests, database rule tests, leak tests and a secret scan.
3. A change to any prompt or model also runs the AI evaluation set.
4. Merging to the main branch deploys to staging automatically.
5. Production releases happen once a week, on a fixed day, from a tagged version.
6. Database changes only move forward. A mistake is fixed by a new migration, never by editing an old one.
7. Unfinished features sit behind a flag, so the main branch is always releasable.

Small fixes that touch only app code can reach members the same day through Expo's over-the-air updates. Anything that changes native code goes through store review.

## Testing

| Kind | Covers | Runs |
| --- | --- | --- |
| Unit | Logic in shared packages and server functions | Every pull request |
| Database rules | Every table refuses the wrong reader | Every pull request |
| Leak tests | Private data never appears in shared flows | Every pull request |
| AI evaluation | Coaching, mediation and safety scenarios | Every prompt or model change, and weekly |
| End to end | Sign-up, a coach conversation, a check-in, and later an invitation through to an agreement | Before every release |
| Manual on real phones | One low-cost Android phone and one iPhone | Before every release |

## Monitoring

| Signal | Target or alert |
| --- | --- |
| Crash-free sessions | 99.5% or more |
| Time for a coach reply to start | Under 2 seconds for 95% of replies |
| Server function errors | Alert above 1% in any hour |
| AI spend | Alert when a day exceeds twice the weekly average |
| Safety flags | Reviewed weekly as counts by category |
| Reminder delivery | Alert if the scheduled job misses a run |

A short written note every Friday records the week's numbers against the gate targets.

## Risks to the schedule

| Risk | Effect | Response |
| --- | --- | --- |
| SMS sender registration is slow | Phone login is not ready for the beta | Run the beta with email login codes and switch to SMS before public release |
| A store rejects the app | Release slips by one to three weeks | Send an early build for review in week 14, and keep the store's rules for AI and relationship apps in view from the start |
| The counsellor is not available in time | Safety responses and modules are unreviewed | Engage in week 1. The beta does not start without the safety review |
| AI cost is higher than planned | The free tier is unaffordable | Lower the daily limit, or step down a model tier if the evaluation allows |
| One developer falls behind | Dates slip | Cut scope before cutting quality. The progress reflection and five of the ten modules can follow the release |

## The first week

- [ ] Create the monorepo structure and the automated checks
- [ ] Create the local, staging and production Supabase projects in Mumbai
- [ ] Turn the mockup colours, type and spacing into design tokens
- [ ] Build and deploy the website skeleton
- [ ] Start every item in the Overview document's "Start these now" list
- [ ] Book the first ten interviews

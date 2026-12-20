# Surrender: Implementation Plan

Nov 14, 2026 · @Mukund

The app is built in TypeScript end to end: an Expo app for Android and iOS, a managed Postgres backend in Mumbai, and Claude for the coach and the mediator. One full-time developer can release Me to the stores in about 17 weeks and Us about 10 weeks after that.

## What each document answers

| Document | Question it answers |
| --- | --- |
| [Product plan](01-product-plan.md) | What exactly ships in each release, and how do we know a feature is done? |
| [Architecture](02-architecture.md) | What are the parts of the system, and how do they talk to each other? |
| [Data model](03-data-model.md) | What is stored, where, and who can read it? |
| [AI system](04-ai-system.md) | How do the coach, the mediator and the safety check work, and what do they cost? |
| [Security and privacy](05-security-and-privacy.md) | How is the wall between private and shared data enforced? |
| [Engineering and delivery](06-engineering-and-delivery.md) | How is the code organised, tested, released and monitored? |

## Technical decisions

| Area | Decision | Why |
| --- | --- | --- |
| Language | TypeScript everywhere | The founder's strongest language, shared types between app and backend |
| Mobile app | Expo (React Native), one codebase for Android and iOS | Couples often have one phone of each kind, and Us needs both partners |
| Backend | Supabase in the Mumbai region: Postgres, login, realtime, storage, server functions | Least operations work for one developer, and data stays in India |
| Privacy wall | Private and shared data in separate database schemas, reached through separate database roles | The mediator's code is unable to read private data, even by mistake |
| AI | Claude API behind our own interface. Claude Opus 5.5 for coach and mediator, Claude Haiku 5.5 for the safety check | Quality matters most in these conversations. The interface lets us change model or provider later |
| Payments | App Store and Play billing through RevenueCat | Stores require their billing for digital subscriptions. RevenueCat handles both |
| Notifications | Expo push, sent by a scheduled server job | The daily check-in habit depends on reliable reminders |
| Website | Next.js on Vercel for the waitlist and quiz | Fast to ship in week one, same language as the app |
| Monitoring | Sentry for errors, PostHog for product analytics | Neither ever receives message content |
| Code | One monorepo for app, website, backend and AI prompts | One pull request can change a feature end to end |

## Timeline

The build takes about 27 weeks to reach Us, with a gate after each stage.

| Weeks | Stage | What exists at the end | Gate |
| --- | --- | --- | --- |
| 1 to 2 | Waitlist | Website with the pitch, the expectations quiz, the waitlist and the partner invite |  |
| 3 to 6 | Validation and spikes | Interviews done. Three technical spikes proven: coach prototype with evals, the privacy wall, phone login with SMS | Gate 1: 1,000 sign-ups in four weeks |
| 7 to 14 | Build Me | Login, expectations profile, private coach, daily check-in, ten principles |  |
| 15 to 17 | Beta and release | Closed beta with waitlist members, fixes, store review, public release | Gate 2, four weeks after release: 25% still active in week 4 |
| 18 to 27 | Build Us | Partner invite, shared space, mediator, agreements, weekly check-in, couple plan | Gate 3: half of invited partners join |
| Later | Build Match | ID verification, matching, guided chat, family sharing | Opens city by city |

These are estimates for one full-time developer. Store review, SMS registration and the counsellor's review are outside our control and can each add a week or two.

## Start these now

Each of these has a waiting time, so they should begin in week 1 and run alongside the build.

- [ ] Decide the final name. It blocks the domain, the store listings and the trademark
- [ ] Register the company
- [ ] Enrol in the Apple Developer Program as an organisation, which needs a D-U-N-S number
- [ ] Open the Google Play Console account
- [ ] Register on a telecom DLT platform for the SMS sender name and login message template, which Indian rules require for login codes
- [ ] Open the AI provider account and confirm its data terms in writing
- [ ] Engage a practising relationship counsellor for the review work
- [ ] Brief a lawyer on the privacy policy and terms

## Open questions

- [ ] Which AI model tier do we launch on? The AI system document gives three options with their cost per user
- [ ] Do we bring in a part-time designer during the Me build, or work from the mockups alone?
- [ ] Who are the first 50 beta testers? The waitlist should ask for volunteers

# Architecture

One mobile app talks to one managed backend. Every AI call goes through a server function, and private and shared data are separated inside the database.

```
  Mobile app (Expo, Android and iOS)        Waitlist website (Next.js on Vercel)
                 |                                        |
                 v                                        v
+-------------------- Managed backend in Mumbai (Supabase) --------------------+
|  Phone login          Server functions            Database with access rules |
|  Realtime updates       Coach service    ------>    Private data (Me)        |
|  Scheduled jobs         Safety check               ======= the wall =======  |
|                         Mediator service ------>    Shared data (Us)         |
+------------------------------------------------------------------------------+
        |              |              |              |              |
        v              v              v              v              v
   Claude API     SMS provider    Push alerts     Payments      Monitoring
```

The app never calls the AI directly. The coach service can reach only private data and the mediator service only shared data, which is what makes the privacy promise enforceable.

## Components

| Component | Technology | Responsibility |
| --- | --- | --- |
| Mobile app | Expo, React Native, TypeScript, Expo Router, TanStack Query | Every screen. Holds no AI keys and no business rules beyond display |
| Website | Next.js on Vercel | Waitlist, quiz, partner invite landing page, legal pages |
| Login | Supabase Auth with phone one-time codes | Identity. One account per phone number |
| Database | Postgres with row-level security | All data, and the rules for who can read each row |
| Realtime | Supabase Realtime | Keeps a shared space and a mediated conversation in sync on both phones |
| Server functions | Supabase Edge Functions, TypeScript on Deno | Coach, mediator, safety check, invites, billing events, account deletion |
| Scheduled jobs | Postgres cron calling server functions | Check-in reminders, agreement follow-ups, monthly reflections |
| AI | Claude API through the official TypeScript SDK | Coach replies, mediator replies, safety classification, memory updates |
| Payments | RevenueCat over App Store and Play billing | The couple plan, and later Match membership |
| Push | Expo push service over FCM and APNs | All notifications |
| Monitoring | Sentry and PostHog | Errors and product analytics, with no message content |

## How a coach message flows

1. The app sends the message to the coach function with the member's login token.
2. The function confirms who the member is and that they are under today's message limit.
3. The safety check classifies the message. A flagged message gets a fixed, counsellor-reviewed response and skips the next step.
4. The function builds the context: the coach instructions, the ten principles, what the coach remembers about this member, and the recent messages.
5. It calls Claude with streaming, and the reply appears in the app word by word.
6. Both messages are saved in the private schema.
7. After the conversation goes quiet, a background step updates the member's memory with any new goal or commitment.

## How a mediated turn flows

1. A partner sends a message to the mediator function.
2. The function confirms they belong to this shared space and that it is their turn.
3. The safety check runs with the couple-specific categories.
4. The message is saved in the shared schema, and Realtime delivers it to the other partner's phone.
5. When the step's conditions are met, for example both partners have given their side, the function calls Claude with shared content only and saves the mediator's reply.
6. When both partners accept a proposed agreement, an agreement row is created with its review date.

## How reminders flow

A scheduled job runs every fifteen minutes. It selects members whose chosen reminder time falls in that window and who have not checked in today, and sends each a push notification. The same job sends agreement review reminders on their due date.

## Choices and the alternatives rejected

| Choice | Alternative considered | Why we did not take it |
| --- | --- | --- |
| Managed Supabase | Custom backend on AWS | Servers, deployments and monitoring would take a solo developer's time away from the product |
| Postgres | A document database such as Firestore | Agreements, expectations and matching are relational, and row-level security fits the privacy wall |
| Expo | Two native apps | Two codebases for one developer |
| AI calls from server functions | AI calls from the app | Keys would ship inside the app, and the safety check could be bypassed |
| RevenueCat | Direct store billing code | Two store integrations and receipt validation to build and maintain |
| One AI interface of our own | Calling the SDK from many places | A single place to change model, add fallbacks, log usage and run evaluations |

## Known limits and ways out

| Limit | When it bites | Way out |
| --- | --- | --- |
| Server functions have a time limit per request | Long background AI jobs | Move the AI service to a small container in Mumbai behind the same interface |
| Dependence on Supabase | Pricing or reliability changes | It is standard Postgres with migrations in our repo, so the database can move to another host |
| AI processing happens outside India | A stricter reading of data protection rules | Covered in the Security and privacy document. Options include a cloud-hosted Claude deployment in an Indian region, if available |
| One developer | Illness or overload | Everything is in the monorepo with setup documented, so a contractor can start in a day |

## Environments

| Environment | Purpose | Data |
| --- | --- | --- |
| Local | Development on the laptop, using the Supabase command-line tools | Seed data only |
| Staging | Testing builds before release, used by beta testers' test accounts | Synthetic data only |
| Production | Real members | Real data, with access limited to the founder |

Each environment has its own database, keys and AI workspace. Production keys never exist on a laptop.

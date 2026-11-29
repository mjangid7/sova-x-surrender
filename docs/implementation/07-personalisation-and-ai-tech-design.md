# Personalisation and AI help: high-level tech design

How the product design in [11-personalisation-and-ai-design.md](../11-personalisation-and-ai-design.md) is built: in the app today with mock data and rules, and on the backend described in [02-architecture.md](02-architecture.md) and [04-ai-system.md](04-ai-system.md) next. Every device-side module was written behind the contract the server will meet, so the screens don't change when the backend arrives.

## 1. Overview

```
 Member input                     Selection                         Screens (same for everyone)
 ────────────                     ─────────                         ───────────────────────────
 gender, age, situation,  ──►  selection rules  ──┐
 children                      (learn/personal,    │
                                engine forYou)     ├──►  feed: questions, stories, guides
                                                   │     growth lessons, coach tip,
 check-ins, check-ups,    ──►  insight model   ────┤     check-up, Talk starters,
 answers, quick checks          read → plan        │     shortcuts, Match visibility
                                (learn/insight)    │
                                                   └──►  Picked for you, Your plan, nudges
 structured answers       ──►  answer cache    ──────►   check-in reply, check-up read,
                                (learn/ai-cache)          love-profile read
```

| Layer | On the device today | On the server later |
| --- | --- | --- |
| Member context | Preview store (`lifeStage`, `gender`, `kids`) and the profile | `core.member_context` row, read by every function |
| Content | `@surrender/shared/engine` JSON packs, `learn/growth.ts`, `learn/checkups.ts` | Same packs, shipped with the app and served by version from storage |
| Selection rules | `learn/personal.ts`, engine `forYou`, `learn/feed.ts` | Same TypeScript in `@surrender/shared`, run in the app (no round trip) |
| Insight model | `rulesModel` in `learn/insight.ts` | `insight` server function calling Claude with structured output |
| Answer cache | `AnswerCache` in `learn/ai-cache.ts`, persisted on the phone | `ai.responses` table shared by all members, behind the same `Responder` contract |
| Nudges | Previews on Your plan | Scheduled jobs and Expo push |

## 2. Member context

```ts
interface Me {
  gender: "man" | "woman" | null;     // null = prefer not to say
  age: number;                         // 18–40, from date of birth or the check-in
  stage: Stage;                        // exploring | dating | settling | committed
  situation: Situation;                // 11 options, decides the stage
  kids: boolean;
  restarting: boolean;                 // separated, divorced or widowed
}
```

- `situationStage` maps each situation to a stage, so the generic stage content still applies. Profile `relationship_status` keeps its six server values; the device keeps the exact situation (`statusOf` in onboarding).
- Gender is stored on the device only today. On the server: a nullable `gender` column on `core.profiles`, readable only by the member and the coach function, never used for analytics or shown to a partner.
- Date of birth: `formatBirthDateInput` adds dashes as digits are typed; the native calendar picker is the alternative. Under-18s are refused on the device and by a database check.
- Situation lock: `lifeStage.askedAt` starts a 30-day lock (`lockedUntil` in `useLifeStage`). While locked, the profile screen shows the situation read-only and saving keeps the situation and the original `askedAt`; gender, age and children stay editable. On the server, the profile update function enforces the same rule.
- Match visibility: `useMatchVisible()` is false when Match is switched off or the situation is dating, relationship, complicated, engaged or married. The tab is hidden and `withMatchGate` sends deep links to Today. The server's match functions apply the same rule.

## 3. Content targeting

Engine items (`question`, `story`, `guide`) carry `ages`, `stages`, and optionally `situations` and `withKids`. Growth lessons carry `for` (men, women, everyone), `ages`, `stages`, and optionally `situations`, `withKids`, `restart`.

`forYou(items, age, stage, { situation, kids })`:
1. keeps items whose age range and stage fit,
2. drops items written for other situations, or for parents when there are no children,
3. orders situation items first, then narrow age ranges, then broad ones.

Then `lean()` moves items on the member's gender focus topics a few places up, and `boostTopics()` moves items on the insight plan's topics up. Neither removes anything. The item of the day alternates by day between situation items and generic ones.

Tests enforce coverage: every age and stage has at least 8 questions, 2 stories and 3 guides; every situation has at least 4 of its own questions and 1 guide at every age from 22; every gender, age and situation has gendered and shared lessons.

**Same screens for everyone** is a rule of the component layer: components take content, never labels derived from gender or situation. Selections appear only on the check-in screen and Settings › You.

## 4. Insight model

```ts
interface InsightModel {
  read(signals: Signal[], today: string): Reading;  // needs + evidence + member's words
  plan(input: PlanInput): Plan;                      // picks, follow-ups, quick check, nudges, boost
}
```

- **Signal:** `{ day, source: checkin | checkup | answer | quick, text?, mood?, question?, score?, need? }`.
- **Need:** one of 13 ids, with weight, plain-language evidence, and trend (easing, steady, growing from quick checks).
- **Rules model (today):** English and Hinglish keyword lists per need, check-up question → need mapping, mood trend, recency (7 days full weight, 21 days max), lower weight for words on good days, crisis words at overwhelming weight.
- **Plan:** stories and guides filtered to the need's topics from what fits the member, a lesson from the member's allowed lessons, follow-ups filled with the member's own word, a quick check, nudges, and boost topics. A crisis returns support only.

**With Claude (next).** The `insight` function sends the member's recent signals (already redacted of names), member context and the content catalogue ids, and asks for a JSON plan matching the same `Plan` schema, validated with zod. Rules stay as the fallback when the model fails, and as the guard: the safety check from [04-ai-system.md](04-ai-system.md) runs first, and a crisis from either path wins. Generated follow-up questions and nudge texts are short and stored with the plan; generated stories and lessons are drafts that go to a review queue, never straight to members.

## 5. Answer cache and dataset

```ts
interface Ask { kind: "checkin" | "checkup" | "profile"; context: Record<string, string>; answers: string[] }
interface Responder { respond(ask: Ask): Promise<{ text; source: cache | similar | dataset | generated; key; similarity }> }
```

- **Fingerprint:** `kind` plus the sorted context and the de-duplicated, sorted answers, hashed. Order and repeats don't matter.
- **Similarity:** answers to the same question count as one question (`q:x=1` against `q:x=2` is one difference); tags are compared as shared over all. A cached answer is reused at 75% or more, only with identical context.
- **Privacy:** asks are built from structured answers only. Free text is turned into needs on the device (`checkinAsk`), so no note, name or id reaches a fingerprint or a cached response.
- **Kinds today:** check-in replies, check-up reads, love-profile reads and Untangle reads (`untangleAsk`: kind of complicated plus the eight scores; `learn/untangle.ts` holds the pure scoring).
- **Dataset:** generated for the common patterns (11 situations × (all fine + each area needing care) = 77 check-up reads, 3 mood bands × 8 tags = 24 check-in replies). Rebuilt on load on the device; on the server, written by a batch job with the model and reviewed before serving.
- **Invalidation:** every entry records the model version; a new version stops serving old entries and regenerates on demand.

**Server tables (next).**

| Table | Columns | Notes |
| --- | --- | --- |
| `ai.responses` | `key` pk, `kind`, `context` jsonb, `answers` text[], `text`, `model`, `origin` (dataset, generated), `reviewed_at`, `hits`, `created_at`, `last_used_at` | Shared by all members; holds no member data |
| `ai.response_events` | `key`, `served_at`, `source`, `similarity`, `rating` | For re-analysis: which answers are served most, which are rated down |
| `me.signals` | `member_id`, `day`, `source`, `mood`, `question`, `score`, `need`, `text` (encrypted) | Private, row-level security to the member; deleted by "forget" |
| `me.plans` | `member_id`, `day`, `plan` jsonb, `model` | Today's plan, so screens load without waiting for the model |
| `me.nudges` | `member_id`, `send_at`, `text`, `need`, `sent_at` | Scheduled by jobs; respects quiet hours and "nudges off" |

Similar-match lookup on the server: exact key first, then a candidate query on `(kind, context)` with array overlap on `answers`, scored in the function. Free-text answers later use embeddings with a high similarity threshold and only for responses that contain no personal detail.

## 6. Privacy, safety and controls

- Signals and plans are private data (the Me side of the wall in [02-architecture.md](02-architecture.md)); the mediator and partner never read them.
- "Pause personal picks" stops reading signals and shows the generic feed. "Forget what the coach noticed" deletes signals, follow-up answers and quick checks up to today.
- "Why am I seeing this?" shows the evidence in plain words, never a diagnosis.
- Helplines (Tele-MANAS 14416, women's helpline 181, emergency 112, free legal aid 15100) sit in one reviewed list (with the fixed responses in `packages/ai`) and must be verified before launch.
- The cache stores no member data, so serving it across members is safe by construction; dataset responses are reviewed by the counsellor.

## 7. Nudges

Today: previews on Your plan with an off switch. Next: the plan writes up to three nudges a day per member; a scheduled job sends them via Expo push at the plan's time, inside the member's quiet hours and reminder settings, at most one per need per day, and stops a need's nudges when quick checks show it easing.

## 8. Moving from preview to backend

1. Add `gender`, `situation` and `kids` to the profile and save them from onboarding and the check-in.
2. Write signals to `me.signals` from check-ins, check-ups and answers.
3. Ship the `insight` function with Claude and the rules fallback; the app calls it after a check-in and once a day, and caches the plan.
4. Move the answer cache to `ai.responses`, seed it with the reviewed dataset, and switch `answerCache` to the server `Responder`.
5. Turn on scheduled nudges.

Each step keeps the device rules as the fallback, so the app never shows an empty state because the model is slow.

## 9. The coach agent

The light agent harness (knowledge graph, Gemini 3.5 Flash-Lite, budget and fallbacks) that powers coach replies, questions and stories written for each member is in [08-coach-agent-harness.md](08-coach-agent-harness.md).

## 10. Testing

`apps/mobile/test/personal.test.ts` (selection and coverage), `insight.test.ts` (needs, crisis, plans), `ai-cache.test.ts` (fingerprints, privacy, exact and similar reuse, dataset, persistence), and `packages/shared/test/engine.test.ts` (schema, citations, situation coverage).

# Surrender as a life super app: analysis and plan

Nov 15, 2026 · @Mukund · Status: proposal, awaiting decisions

This document takes the research on 27 apps (two research documents from Nov 2026) and works out how Surrender grows from three modes into one app for personal growth and relationships. It maps every researched feature against what is already built, proposes how the app is organised, says what changes in the AI, the data and privacy, and sets out a phased roadmap. Every useful feature is kept: the few that are risky in their original form are kept in a safer form, nested in one of the five tabs. Nothing in it is built yet. Open decisions are listed at the end.

## Summary

- **Most of the research fits the founding idea.** About two thirds of the researched features deepen what Surrender already is: a private coach, a neutral mediator, written agreements and small daily habits. The app already has the spine (Me, Us, Match, the coach, the mediator and the privacy wall), so the super app is mostly new rooms on the same house, not a new house.
- **The biggest gains are in conflict and daily rhythm.** Private preparation before a mediated topic, a cooling-off rewrite before a heated message is sent, shared couple memory, double-blind daily questions and a visible streak would each make Us stickier and Me more useful alone. These come first.
- **Three areas need a product decision before any code:** the tab layout (the two research documents disagree), the positioning (one research document frames the app around masculine and feminine polarity, which the founding documents rule out), and how far "life" now reaches (the founding documents exclude general life coaching).
- **Some ideas carry real privacy or legal weight:** cycle tracking, voice and in-person listening, family circles and an intimacy deck. They are planned late and behind explicit consent, and each needs a lawyer's view under India's data protection law.
- **Nothing is dropped.** Mukund asked (Nov 15, 2026) to keep every useful feature. Seven ideas are kept in a changed form because the original version is unsafe or breaks a founding rule: the multi-model council, philosopher personas, a keyboard extension, AI-computed relationship scores, a document vault, no-account use and the five systemic dimensions. The section "Features kept in a safer form" says what changes and why.

## Where the research and the founding documents disagree

These are the points where following the research would change a decision already written down. Each needs Mukund's call.

| # | Topic | The research says | The founding documents say | Recommendation |
| --- | --- | --- | --- | --- |
| 1 | Tab layout (decided: Today, Coach, Grow, Us, Match) | The master specification proposes five tabs: Gate and Mastery, Mirror and Courtship, Conflict Studio, Rhythm and Rituals, Presence and Play. The feature analysis maps everything onto Me, Us, Mediator and Match | Three modes, Me, Us and Match. The built app has Today, Coach, Learn, Us and Match (hidden) | Keep the modes and grow them. Five tabs: Today, Coach, Grow, Us, Match. The mediator lives inside Us, not as its own tab. See "How the app is organised" |
| 2 | Positioning | "Complementary masculine-feminine polarity" replacing "50/50 scorekeeping", with a gold "masculine lead" colour and a rose "feminine yield" colour | "Never framed against women, men or any movement, and roles are chosen by each couple." The principles "do not say that men must lead and women must follow." Product rule 8: same rules and features for men and women | Keep the founding stance. Lead and yield stay as roles each couple chooses per area, shown in neutral colours, never tied to gender |
| 3 | Scope of "life" | Stoic journaling, emotional regulation, habits, life direction (Path), family time | "It is not a general assistant for career, fitness or productivity." General life coaching is out of scope for the first version | Widen the scope to personal growth that makes someone a better partner and family member: emotions, character, duty, habits that affect the relationship. Keep career, fitness and productivity out |
| 4 | Scores | A 0 to 100 relationship health score (Bridge) and harmony score (Relationship Mend), sentiment rings and emotion donuts | Progress "is never a score, and matches never see it" | No scores of a person or a relationship. Show streaks, kept agreements and resolved topics instead, which are facts the couple created |
| 5 | Design | "Velvet Dusk": dark indigo canvas with gold, rose and jade | Maroon, marigold and teal on a light ground, built into the app | Keep the current palette. A dark theme is worth adding later, and an evening tint (Vesper's idea) can ride on it |
| 6 | Audience | Invite-only, ages 21 to 40 | Open to adults from 18. Match for 24 to 35, separated and divorced to about 38 | Keep the founding ages. Invite-only is a launch tactic, and can be decided separately |
| 7 | Cycle care | Tides gives "the male partner" care cues for "her" cycle | Same rules and features for everyone | If built, the tracking member chooses what to share and with whom. Copy never assumes the genders of the couple |
| 8 | Out-of-scope list | Shared to-do domains, voice sessions, in-person listening | Shared calendars and lists, and voice and video calls, are out of scope | Domain ownership fits as agreements, so it is in. Voice is deferred to a later phase after a privacy review |

## Feature map

Every feature from both research documents, grouped by the job it does. "Built" means it is on main today. "Partly" means something close exists and the work is an extension. "New" means nothing exists. The phase refers to the roadmap below.

### Conflict and mediation

| Feature | Source apps | Status today | Where it goes | Phase |
| --- | --- | --- | --- | --- |
| Topic threads with turn-taking and a step header | Aligned, Rezon, Coupla | Built: topics run through five steps with turns, in real time | Us | — |
| Neutral AI mediator that takes no side | Aligned, Coupla, CouplesGPT ("not a yes-man") | Built: mediator prompt and ground rules | Us | — |
| Reflecting each side back, naming common ground first | Aligned, Bridge | Built: steps 2 and 3 | Us | — |
| Praise for constructive openings and honest admissions | Aligned | Partly: the prompt can be tuned, no explicit rule | Us | A |
| Turning complaints into a shared goal with daily, weekly and monthly actions | Aligned, BetweenUs ("us against the problem") | Partly: step 4 offers options, step 5 drafts an agreement | Us | A |
| Written agreements both accept, with a review date | Aligned, BetweenUs, Bridge | Built | Us | — |
| Private intake before a topic opens: what happened, how I feel, what I need | Aligned, BetweenUs, Coupla | New | Us (private draft, shared on send) | A |
| Private reflection room to step out of a heated topic | Aligned, Rezon, PairLume | Partly: the private coach exists, but is not linked to a topic | Us, opening the coach | A |
| Cooling-off rewrite: draft held back, offered as an "I" statement, sent only after the writer confirms | Buffer4Couples, Rezon, Bridge | New | Us | A |
| Specificity prompts when someone writes "you always" | Rezon | Partly: ground rule 4 asks for needs, not specifics | Us | A |
| Pattern tags under a message, such as blame or dismissal, with a tap to explain | Resolve | New | Us, shown to the writer first | A |
| What the partner may be feeling underneath, on request | Resolve, Relationship Help | New | Us | A |
| Surface dispute mapped to the underlying need (respect, safety, appreciation) | Rezon, BetweenUs | New | Us | A |
| Issue map of what both agree on and where they differ | BetweenUs | Partly: step 3 does this in prose | Us | A |
| Compromises with clear trade-offs for each partner | BetweenUs | Partly: step 4 options | Us | A |
| Conflict temperature (calm, simmering, flooded) with a pause | Resolve, Buffer4Couples | New | Us | A |
| Shared couple memory of past topics, agreements and sensitivities | PairLume | New: the coach has private memory, Us has none | Us | A |
| Pattern view of recurring triggers over time | Resolve | New, built on couple memory | Us | C |
| Complete a session and archive its takeaways | Coupla | Built: a topic ends in an agreement or is closed | Us | — |
| Guided journeys by domain: Talk, Money, Household, Intimacy | Bridge, Knowly | Partly: compare expectations suggests topics by area | Us | B |
| Whole-loop domain ownership ("the invisible to-do list") | CouplesGPT | New as a type of agreement | Us | A |
| Micro-commitment pacts, such as a heads-up text when plans change | CouplesGPT | Built as agreements, with a template to add | Us | A |
| Logic-to-feeling translation between styles | Relationship Help | New, as a mediator move | Us | A |
| Paste or upload a chat from another app for analysis | Resolve | New | Coach | D |
| Dual-phone live voice session | Coupla | New | Us | D |
| One phone listening to an in-person talk, with speakers separated | Relationship Mend | New | Us | D |
| Spoken venting turned into talking points | Rezon | New | Coach | D |
| Session templates for high-stakes talks | Relationship Mend | New | Us | B |
| Harmony score, sentiment ring and emotion donut | Relationship Mend | New, kept in a safer form: each partner rates the talk privately, plus factual talk-time balance. No AI score of a person | Us, after a topic or in-person talk | C |
| De-escalation help inside WhatsApp | Resolve | New, kept in a safer form: a share-sheet action "Ask Surrender before replying" instead of a keyboard | Coach | D |
| Document vault | BetweenUs | New, kept in a safer form: attachments on an agreement (a budget, a schedule, a chore rota) | Us, inside agreements | C |
| Crisis detection and helplines | Aligned | Built: safety check, helplines, mediation stops on signs of control | All | — |

### Personal growth (Me)

| Feature | Source apps | Status today | Where it goes | Phase |
| --- | --- | --- | --- | --- |
| Private AI coach with memory the member controls | PairLume, Path | Built | Coach | — |
| A reply to every daily check-in | FitGether | Built: the coach replies to each check-in | Today | — |
| Struggle-based start: "What's weighing on you?" | Virtus | New: onboarding asks status and language only | Onboarding | B |
| Seven-day starter paths matched to that struggle | Virtus, Vesper (28-day plans) | New: the ten principles are one fixed path | Grow | B |
| Two-prompt emotion entry: how I feel, how I want to feel | HowMe | New | Grow | B |
| Five-step regulation: name, breathe, unpack, reframe, what is it for | HowMe | New, as a guided flow | Grow, and offered by the coach | B |
| Clarity tool: what I can control and what I cannot | Stoic Says | New | Grow | B |
| Nightly duty review: how did I do as partner, child, parent, friend | True Stoic | New | Today, evening | B |
| Daily wisdom with a "what it means" card, quotes verified | Daily Quotes, Virtus | New: lessons exist, daily content does not | Today | B |
| Guided writing that opens up to free writing | Virtus | Partly: the check-in has a free text field | Grow | B |
| Life direction: values and a picture of who I want to become | Path | Partly: principle 5 asks about a ten-year picture | Grow | C |
| Attachment style, love language and conflict style in one profile | LoveType | New: the expectations profile covers roles, not styles | Grow | C |
| A personal "how to love me" manual | LoveType | New | Grow, shareable to Us | C |
| Philosopher persona chat | True Stoic | New, kept in a safer form: "wisdom lenses" (Stoic, Gita, Sufi, elder's advice), labelled as a lens and never as the real person | Coach, and Grow | C |
| Multi-model council and auto routing | Unium | New, kept in a safer form: "Second opinion" for big decisions, answering from several perspectives (yours, your partner's likely view, a family elder's) on one provider | Coach | C |

### Daily rhythm and habits

| Feature | Source apps | Status today | Where it goes | Phase |
| --- | --- | --- | --- | --- |
| Daily check-in with a streak count | Virtus, Renew | Built | Today | — |
| Consistency heatmap over months | Virtus, Daily Quotes | New | Today and Grow | B |
| Forgiving streaks that survive a missed or swapped day | Renew | New: the streak resets today | Today | B |
| 21-day yes-or-no goal, with a coach reply each day | FitGether | New | Grow | B |
| Morning and evening ritual checklist | Renew, Path | New | Today | B |
| Before-and-after view: did a habit help how I feel | Renew | New, from check-in moods | Grow | C |
| Gentle nudges timed to the member's day | Renew, Knowly | Partly: one check-in reminder | Today | B |
| 365-day ladder with badges | Daily Quotes | New: quiet milestones at 7, 21, 63 and 365 days | Grow | C |
| Evening tint and a dark theme | Vesper | New | App-wide | C |
| Shareable quote cards | Vesper, Daily Quotes | New | Grow | C |

### Couple connection and play

| Feature | Source apps | Status today | Where it goes | Phase |
| --- | --- | --- | --- | --- |
| One appreciation a day | Knowly, Bridge | Built | Us | — |
| Weekly check-in together | Couple's Mirror | Built | Us | — |
| Compare expectations, after both consent | LoveType, Couple's Mirror | Built | Us | — |
| Double-blind daily question that unlocks when both answer | Closer, Knowly | New | Us, and later circles | B |
| Searchable archive of past answers | Closer | New | Us | B |
| You, Partner, Together views with a calm primer before gaps are shown | Couple's Mirror | Partly: compare shows both, with no primer | Us | B |
| One focus area a week | Couple's Mirror | Partly: the weekly check-in allows one new agreement | Us | B |
| Partner mood status, visible all day | Knowly | New | Us | C |
| Little things vault: favourite food, sizes, comfort meals | Tides | New | Us | C |
| Milestones and countdowns | Knowly | New | Us | C |
| Games and quizzes to play together | Knowly | New | Us | C |
| Double-blind idea deck where only shared yeses show, with "not for me" | UnityPulse | New | Us | C (dates), D (intimacy) |
| "Tonight" dice from shared yeses | UnityPulse | New | Us | C |
| Relationship landscape across five dimensions | Couple's Mirror | New, kept in a plainer form: the five dimensions renamed in everyday words, as an optional view in the weekly check-in | Us | C |

### Family and circles

| Feature | Source apps | Status today | Where it goes | Phase |
| --- | --- | --- | --- | --- |
| Separate circles: couple, parent and child, family | Closer | New: a space holds exactly two people | Us, renamed in the UI as circles | C |
| Double-blind daily question across a circle, with "waiting for" counts | Closer | New | Circles | C |
| Visits left with a parent, with a one-tap visit log | Visits Left | New | Grow, private | C |
| Home screen widget | Visits Left | New: needs native widget work | Device | D |
| Family view of a match's profile | — | Built in Match, behind the flag | Match | — |

### Cycle care

| Feature | Source apps | Status today | Where it goes | Phase |
| --- | --- | --- | --- | --- |
| Cycle tracking with a phase translated into plain words | Tides | New | Grow, private | D |
| Daily care cue for the partner, from the phase only | Tides | New | Us | D |
| "Explain today", "Hard day" and "Repair" one-tap messages | Tides | New. "Hard day" is useful without any cycle data | Us | B for Hard day, D for the rest |
| Shared colour-coded calendar | Tides | New | Us | D |
| Fine-grained sharing controls | Tides | New | Settings | D |

### Account, billing and platform

| Feature | Source apps | Status today | Where it goes | Phase |
| --- | --- | --- | --- | --- |
| One link to join a partner | Unium | Built: invite link | Us | — |
| One plan covers both partners | Unium, CouplesGPT | Built: couple plan | Us | — |
| Biometric lock | UnityPulse | Built: optional app lock | Settings | — |
| Try before signing up | Virtus, Visits Left, Couple's Mirror, LoveType | Partly: the expectations quiz works without an account. Add the love profile test and visits left, kept on the device until the member signs up | Website and onboarding | B |
| Many languages | PairLume, Coupla | English and Hinglish. Hindi next, then regional languages | App-wide | D |
| Counsellor directory and booking | PairLume | New: a vetted list the coach can point to, booking later through partners | Coach | D |

## How the app is organised

### Tabs

Five tabs, built on the modes the app already has.

| Tab | Mode | What lives there | Research tab it absorbs |
| --- | --- | --- | --- |
| Today | Me and Us | Check-in, heatmap, morning and evening rituals, today's question, any agreement due, partner's mood | Rhythm and Rituals, part of Presence and Play |
| Coach | Me | The private coach, reflection rooms opened from a topic, the clarity tool and regulation flows started by the coach | Part of Gate and Mastery |
| Grow | Me | The ten principles, starter paths, emotion entries, 21-day goals, daily wisdom, the love profile and manual, visits left, later cycle care | Gate and Mastery |
| Us | Us | The shared space or circles: topics and the mediator, agreements, appreciation, weekly check-in, daily question, compare, play and dates | Conflict Studio, Mirror and Courtship, Presence and Play |
| Match | Match | Unchanged, behind its flag | Courtship |

Why not the five research tabs: they cut across the privacy wall. "Conflict Studio" holds both the private reflection room and the shared mediator, and "Rhythm and Rituals" mixes private cycle data with shared partner cues. In the mode layout, the tab tells the member who can see what they are looking at, which is the promise the whole app rests on. A separate Mediator tab would also be empty for every member without a partner in the app.

"Learn" becomes "Grow" because it now holds more than lessons.

### The AI: one module, four roles

The app keeps its single AI module (`packages/ai`). What changes is the number of roles and what each may read.

| Role | Reads | Writes | New in this plan |
| --- | --- | --- | --- |
| Coach | One member's private data | Private replies and memory | Starter paths, regulation and clarity flows, 21-day goal replies, nightly review replies |
| Drafting helper | The member's own unsent draft, and the topic's shared messages | A suggested rewrite, shown only to the writer | New role. Powers the cooling-off rewrite, private intake and pattern tags shown to the writer |
| Mediator | Shared messages, compared expectations and couple memory | Shared replies, draft agreements, couple memory | Couple memory, issue map, need mapping, temperature and pause, "what they may be feeling" |
| Safety check | The new message and a few before it | A category and severity, never text | Unchanged, applied to every new role |

The drafting helper is the one new crossing point, so its rules are strict. It never reads the private coach or memory. Its suggestion is visible only to the writer, and nothing reaches the partner until the writer taps send on the exact words that will be sent. The raw draft is not stored after sending. This keeps the founding promise that nothing private appears in Us, because the only thing that crosses is text the member chose to send.

All roles keep the existing stance: no flattery, no taking sides from one side of the story, and stopping on signs of abuse or control. Philosopher personas and multi-model council are not added. The coach can quote Seneca or the Gita, and every quote shown comes from a verified, curated list, never from the model's memory.

### Data and privacy

The four layers of the privacy wall stay. New data goes into the existing schemas by who may read it.

| New data | Schema | Who can read | Notes |
| --- | --- | --- | --- |
| Emotion entries, 21-day goals, nightly reviews, ritual completions | `private` | The member | Bodies encrypted like check-ins |
| Love profile answers | `private`, with an explicit share to `shared` | The member, and the partner only after the member shares | Same consent model as compare expectations |
| Visits-left people and visit logs | `private` | The member | Names of family members are personal data of third parties, so keep them minimal |
| Cycle logs | `private`, in a separate table with its own key | The member only | Health data. Never sent to the AI as raw dates unless the member asks the coach about it |
| Cycle sharing | `shared` | Both partners | Only the phase name and the care cue the tracking member allowed, never dates or symptoms |
| Drafts and rewrites | Not stored | — | Held in memory for the request only |
| Couple memory | `shared` | Both partners, who can see and delete every row | Mirrors the coach memory controls |
| Daily questions and answers | `shared` | Circle members, with answers hidden by a database rule until every member has answered | The double-blind lock is enforced in row-level security, not in the app |
| Idea deck answers | `shared` | Only matched yeses are readable by the partner. A "not for me" is never readable by anyone else | Enforced in the database, like the daily question |
| Mood status | `shared` | Partner or circle | Short text, expires after 24 hours |
| Circles | `shared` | Circle members | `spaces` gets a kind (couple, family, friends) and a member limit per kind. The mediator and agreements stay couple-only at first |
| Voice audio | Not stored | — | Transcribed and discarded. Both people must start it on their own phones. Needs a lawyer's view first |

New leak tests are added for each feature that touches `shared`, using the same planted-phrase method.

## Roadmap

Each phase keeps the founding gates: none of this replaces the need to launch Me and Us and pass Gate 2 (25% active in week 4) and Gate 3 (half of invited partners join). Phases A and B are chosen because they raise exactly those two numbers.

| Phase | Theme | Contains | Why now | Size |
| --- | --- | --- | --- | --- |
| A | Better conflict | Private intake, cooling-off rewrite, pattern tags to the writer, specificity and need mapping, temperature and pause, issue map and trade-offs, domain-ownership and pact agreement templates, couple memory, reflection room from a topic | The mediator is the paid feature. These make the first mediated topic land, which is what converts to the couple plan | 4 to 5 weeks |
| B | Daily rhythm | Struggle-based start and seven-day paths, two-prompt emotion entry and regulation flow, clarity tool, nightly duty review, daily wisdom, heatmap and forgiving streaks, 21-day goals, rituals checklist, double-blind daily question with archive, compare primer and weekly focus, journeys by domain, Hard day signal, try before signing up | Gives Me a reason to open the app daily without a partner, which is Gate 2 | 5 to 6 weeks |
| C | Know each other, and family | Love profile and manual, little things vault, mood status, milestones, games, date-idea deck and dice, circles for family, visits left, life direction, before-and-after habit view, pattern view, dark theme, quote cards, second opinion, wisdom lenses, after-talk ratings and talk-time balance, attachments on agreements, milestones, relationship landscape view | Widens Us from conflict to closeness, and brings family in | 6 to 8 weeks |
| D | Sensitive and heavy | Cycle care, voice sessions, in-person listening, chat-import analysis, share-sheet reply help, intimacy deck, home screen widget, counsellor directory, Hindi and regional languages | Each needs a privacy and legal review, and voice needs a cost check | After a legal review, each 2 to 4 weeks |

Sizes are rough estimates for one developer with Claude, and assume the existing patterns are reused.

## Features kept in a safer form

Every researched feature has a place in the five tabs. These seven are the ones whose original form is unsafe or breaks a founding rule, so each is kept with a change. If Mukund prefers the original form of any of them, that is a decision to make on the item, not a reason to drop it.

| Original idea | Kept as | Where | Why the change |
| --- | --- | --- | --- |
| Multi-model council (Unium) | "Second opinion": one question answered from three perspectives, such as yours, your partner's likely view and a family elder's | Coach | Sending private conversations to several AI providers widens who processes them, which the privacy section and the lawyer review would need to cover. One provider with several perspectives gives the balanced view without that. A true multi-provider council can be added later with explicit consent |
| Philosopher personas (True Stoic) | "Wisdom lenses": the coach answers in the spirit of a tradition, clearly labelled, quoting only from a verified list | Coach and Grow | A model speaking as Marcus Aurelius invents quotes and can sound like an authority it is not |
| Health, harmony and sentiment scores (Bridge, Relationship Mend) | A private "how did that go" rating from each partner, a trend of their own ratings, and factual measures such as talk-time balance and topics resolved | Us | The founding docs rule out scoring a person or relationship. An AI-computed number about the relationship is easy for one partner to use against the other. This is the one item that **conflicts with a founding rule** and needs Mukund's explicit call if he wants the original |
| Keyboard extension for WhatsApp (Resolve) | A share-sheet action: share a message from any app into the coach and get help drafting a reply | Coach | A keyboard extension can read everything the member types in every app, which **is unsafe** for a privacy-first product. The share sheet only sees what the member chooses to share |
| Document vault (BetweenUs) | Attachments on agreements: a budget, a schedule, a chore rota | Us | A place to collect receipts and screenshots against a partner turns repair into a case file. Attachments that look forward keep the useful part |
| No-account and local-only use (Virtus, Visits Left) | Try before signing up: the quiz, the love profile test and visits left work on the device, then move into the account at sign-up | Website and onboarding | The coach and the shared space need an account, but the first taste does not |
| Five systemic dimensions (Couple's Mirror) | The same five dimensions in everyday words, as an optional view in the weekly check-in | Us | The original names ("Distributed Complexity", "Temporal Coherence") are hard to follow, and the seven expectation areas already cover part of it |

Everything else from the research appears in the feature map at its phase, including the badges ladder, the counsellor directory and more languages, which were previously deferred.

## Pricing, if the scope grows

Today Me is free and the couple plan pays for heavier Us use. With more Me features, a possible shape is below. It is a starting point for the decision, not a recommendation to change prices yet.

| Feature group | Free | Couple plan |
| --- | --- | --- |
| Coach, check-in, principles, starter paths, emotion entries, daily wisdom | Yes, coach with a daily limit | Higher coach limit for both |
| Heatmap, streaks, 21-day goals, nightly review | Yes | Yes |
| Daily question, appreciation, mood status, Hard day | Yes | Yes |
| Mediated topics with intake and cooling-off | One a month | Unlimited |
| Couple memory, pattern view, journeys | No | Yes |
| Love profile compare, idea deck, dice, games | Profile yes, compare and play no | Yes |
| Family circles | One circle | Several circles |

## Decisions needed from Mukund

1. **Tab layout.** Decided on Nov 15, 2026: Today, Coach, Grow, Us, Match.
2. **Positioning.** Keep "roles chosen by each couple" (recommended), or adopt the polarity framing from the master specification.
3. **Scope of life.** Widen to personal growth that makes someone a better partner and family member, while keeping career, fitness and productivity out (recommended), or go wider.
4. **Order against launch.** Build phases A and B before the public launch of Me and Us (recommended, as they target Gates 2 and 3), or launch what exists now and add them after.
5. **Cycle care.** Build it in phase D after a legal review, build it sooner, or leave it out.
6. **Voice and in-person listening.** Defer to phase D (recommended), or leave out entirely.
7. **Family circles.** Include in phase C, or keep the app to couples.
8. **Intimacy deck.** Include in phase D with an 18+ store rating, keep the deck to non-intimate date ideas, or leave it out.
9. **Pricing.** Keep the current free and couple plan split with the table above as the starting point, or add a paid plan for singles in Me.
10. **Design.** Keep the current palette and add a dark theme later (recommended), or move to Velvet Dusk.
11. **Scores.** Keep the self-rated and factual version (recommended), or build the original AI-computed health and harmony scores, which changes the founding rule against scores.

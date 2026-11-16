# Inner pages and forms: design

The feed and tabs carried the look of the app, but every page behind them (check-in, questions, guides, forms in Us, Grow and Match, settings, login) was a flat grey form. This note records what the redesign is based on and the rules new pages should follow.

## What the research says

- **One small daily action, and the streak serves it.** Duolingo's growth team found that a streak works when the daily action is simple, when people choose their own goal, and when the first week goes well. Streaks amplify a product people already value; they do not replace it. Sharing a streak with a friend raised daily completion by about 22%. ([Lenny's Newsletter](https://www.lennysnewsletter.com/p/behind-the-product-duolingo-streaks), [Duolingo blog](https://blog.duolingo.com/product-lessons-friend-streak/))
- **A daily question that both people answer.** Paired shows each partner's answer only after both have answered. In a 2025 study of its users, people who had used it for more than three months reported higher relationship quality than new users (7.03 against 5.19), and frequent users more often said the relationship felt stronger (70.6% against 54.1%). Users chose to be there, so this shows association, not cause. ([JMIR mHealth 2025](https://mhealth.jmir.org/2025/1/e55433))
- **Kind, never guilty.** Finch keeps people for years with tiny goals, celebration of small wins and no punishment for a missed day. Its main criticism is clutter. ([Deconstructor of Fun](https://www.deconstructoroffun.com/), [Pratt IXD](https://ixd.prattsi.org/))
- **Calm, rounded, warm.** Headspace uses rounded shapes, warm illustration, short sessions and onboarding that can be skipped. ([Raw Studio](https://raw.studio/blog/how-headspace-designs-for-mindfulness))
- **Forms that feel like a conversation.** One question per screen, large tap targets, a progress bar, and choices before typing. Typeform reports that completion drops below half once a form passes six questions (vendor data).
- **Natural stopping points.** Guilt notifications, streaks that punish and endless feeds build dependence, not affection. A daily list that ends gives people a reason to come back tomorrow and a reason to put the phone down today. (UX Magazine, "Designing for dependence")

The stance: habit-forming and honest. People should come back because the two minutes helped, and leave feeling finished.

## What the app does with it

**Today's three.** Each day has three small things: a check-in, a question and a story. Today shows them as three pips. Finishing one opens a short "moment" sheet with a burst, a line of encouragement and the next step. Finishing all three says "That's today done". There is no fourth thing and no endless feed. Rest days keep the streak (see Rituals), and nothing nags.

**Every inner page has the same skeleton** (`apps/mobile/src/components`):

- `Screen` (`ui.tsx`): a round back button on every page that is not a tab, and a soft glow in the page's colour at the top.
- `PageHero` (`page.tsx`): icon tile, short kicker, title, one-line intro and the privacy badge ("Only you see this" or "You both see this"). The icon and colour for a route come from `lib/page-art.ts`.
- `Steps` (`page.tsx`): a progress bar for anything with more than one screen.
- `Button`: one primary action per screen in the band's accent, a tonal quiet variant, a clearly different disabled state, and a small press spring.
- `Chip`, `Choice`, `Field`: at least 44 points tall, selected state filled with a check, focus border on inputs.
- `useCelebrate()` (`celebrate.tsx`): `celebrate()` for finishing something that matters, `toast()` for small confirmations such as "Saved".

Colours follow the member's age band through `useLook()` (`lib/look-context.tsx`), so inner pages match the feed.

## Rules for new pages

1. Choices first, typing second, voice always offered. Never open with an empty text box.
2. One primary button per screen. Say what it does ("Keep my answer"), not "Submit".
3. Show where the person is: a back button, and a progress bar if there are steps.
4. Say who can see it, on the page, before they type.
5. End with a result: a moment, a toast or the next step. Never drop someone back on a page with no sign that it worked.
6. No guilt. No "you missed", no red badges, no countdowns. A missed day is a rest day.
7. No scores or ratings of a person or a relationship, in line with the founding documents.
8. Motion is short (under half a second) and uses React Native `Animated` only.

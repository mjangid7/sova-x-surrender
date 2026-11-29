# Personalisation and AI help: product design

This document turns every product ask made in the Surrender project so far into one design: who the member is, what the app shows them and why, how the AI helps, and how its answers are reused. It extends the [product overview](pitch/product.md) and the [investor deck](pitch/deck.html) rather than repeating them. The technical design is in [implementation/07-personalisation-and-ai-tech-design.md](implementation/07-personalisation-and-ai-tech-design.md).

Status: everything below is built in the app as a clickable preview with mock data. No backend is needed to try it. Where the AI is mentioned, rules on the phone stand in for the model today, behind the same interface the server model will use.

## 1. The asks this design covers

| # | Ask | What was built | Where in the app |
| --- | --- | --- | --- |
| 1 | Engaged and married members never see Match. Date of birth with a picker, or auto-dashes (11121995 shows 11-12-1995) | Match tab and every Match screen are hidden for members who are dating, in a relationship, in a complicated relationship, engaged or married. The date field formats as you type and has a calendar picker | Tabs, Match screens, onboarding, check-in |
| 2 | A chat between partners, to talk right after learning something | Partner chat with "learning cards" shared from a story, lesson, check-in or question, a scripted partner who reads and replies, and suggested openers for each card | Us › Chat, and "Share with partner" on lessons and stories |
| 3 | Research relationship rules that work, including 2-2-2-2 | A playbook of rules and habits, each labelled with honest evidence strength (2-2-2-2 is labelled as practitioner advice, not proven), and a 2-2-2-2 rhythm tracker | Grow › Playbook, Us › Rhythm, tips on Today |
| 4 | Investor and marketing deck, product documentation | HTML deck and product overview | [docs/pitch](pitch/README.md) |
| 5 | Gender matters: men, women and both should each learn what they need, and the whole feed should adapt | Man / woman / prefer not to say. 63 growth lessons for men, for women and for everyone; the feed leans to each gender's focus topics; coach tips, Talk starters, tool order and shortcuts follow it | Onboarding, check-in, Settings, Grow, Coach, Today |
| 6 | Every "where are you right now" option gets its own help: single, divorced, separated and so on, plus generic content | Eleven situations and "I have children". Each has its own questions, guides, stories, monthly check-up and helplines, mixed with generic items for everyone | Check-in screen, Today, Coach, Check-up |
| 7 | Screens must look the same for everyone; the selection decides the content behind the scenes | No screen names the member's gender or situation ("Your married check-up" became "Monthly check-up", "For men" became "Lesson"). Selections show only where they are set | Every screen |
| 8 | AI reads check-in and question answers, finds a way to help, and shows relevant stories and lessons; later it generates questions, check-ins, stories and notifications | The help loop: answers become needs (stress, low mood, loneliness…), needs pick stories, lessons, a tool and a guide, write follow-up questions, ask a one-tap quick check and schedule nudges | "Picked for you" on Today and after a check-in, Your plan |
| 9 | Build a dataset of questions, answers and AI responses; when two people give the same answers, reuse the cached response | The AI answer cache and a pre-written dataset of common answer patterns, used for check-in replies, check-up reads and love-profile reads | Check-in, Check-up, Love profile, Settings › How AI answers are reused |

## 2. Principles

1. **Same screens for everyone.** Layout, headings and colours never change by gender or situation. Only the content inside changes. Nobody sees a label like "for divorced men"; they simply see the right story.
2. **A shared human core.** Every member gets the "for everyone" lessons and the generic items for their stage. Gender and situation add a layer on top; they never take content away.
3. **Patterns, not rules.** Gendered lessons describe common patterns from research and from how many people in India are raised, and say so. Lessons use "your partner", so they hold whoever someone loves.
4. **Private by default, explainable on request.** What the coach noticed is visible only to the member, behind "Why am I seeing this?". They can pause personal picks or make the coach forget.
5. **Safety beats engagement.** Words that sound like a crisis replace all picks with helplines. Situations with higher risk (separated, divorced, widowed) carry help numbers.
6. **Honest evidence.** Rules and tips carry how strong the evidence is. Popular but unproven ideas are labelled as such.

## 3. Who the member is

| Input | How it's asked | Options | Changes |
| --- | --- | --- | --- |
| Gender | Onboarding step 2; check-in; Settings › You | Man, Woman, Prefer not to say | Growth lessons, feed lean, coach tip, Talk starters, tool order, shortcuts, principle notes |
| Age | Date of birth in onboarding (auto-dashes or calendar); can be overridden on the check-in | 18 to 40 | Age band (Spark, Bloom, Horizon, Hearth, Grove), which content fits, the look |
| Situation | Onboarding step 4; the monthly "Where are you right now?" check-in, locked for 30 days after each answer | Single · Looking · Ready to marry · Dating · In a relationship · It's complicated · Engaged · Married · Separated · Divorced · Widowed | Its own questions, stories, guides and check-up; helplines; Match visibility; partner features |
| Children | Same screens, one toggle | No children / I have children | Parenting and co-parenting items |
| What they share | Check-ins, check-up answers, private answers, quick checks | Free text and scores | The AI help loop (section 6) |

**Once a month, not every day.** Where someone is can change only once every 30 days (set at onboarding or the last change). The goal is progress over weeks, not a feed that swings with a bad day. The Today and Coach screens have no "change" button; the "Has anything changed?" prompt appears on Today when the 30 days are up, and the profile screen is otherwise reachable only from the bottom of Settings, where it shows the date it opens again. Gender, age and children can still be corrected there at any time. Day-to-day changes in how someone feels are handled by the AI help loop (section 6), not by changing their situation.

The eleven situations sit in four groups on the check-in screen so the list stays easy to scan: Single, With someone, Committed, Starting again.

## 4. What changes, by what

| Surface | Gender | Age | Situation | Children | What they shared |
| --- | --- | --- | --- | --- | --- |
| Questions, stories, guides | Leans to focus topics | Filters to fit | Own items first, then generic | Adds parenting items | Leans to topics that help |
| Question and story of the day | Picks from the top of the leaned list | Fits | Alternates own and generic by day | ✓ | |
| Growth lessons | Own gender plus everyone | Fits | Situation lessons first | Co-parenting lesson | Lesson of the day can be a need's lesson |
| Coach tip | From today's lesson | ✓ | ✓ | ✓ | |
| Check-up | Same for all genders | | Four questions per situation plus two for everyone | | Its scores feed the help loop |
| Talk starters | ✓ | | ✓ | ✓ | Strongest need first |
| Coach tool order | Small nudge | | By stage | | |
| Today shortcuts | My cycle for women, cycle care for partners | | Partner tools only with a partner | | |
| Match | | 18+ | Hidden when dating, in a relationship, complicated, engaged or married | | |
| Greeting line | | Band | One line per situation | | |

## 5. Content

- **Life-stage engine** (shared package): questions, illustrated stories and "what to do" guides for every age 18 to 40 and every stage, each cited. Situation items are tagged with the situations they're for and, where needed, "with children". Coverage: every situation gets at least four of its own questions and one guide at every age, enforced by tests.
- **Situation content:** 55 questions, 14 guides and 8 stories written for the situations the generic stages don't cover well. Examples: "Table for one" (happily single), "The biodata meeting" (ready to marry), "On read, again" (it's complicated), "The wedding is not the marriage" (engaged), "Two homes, for now" (separated), "Marital status: divorced", "Handover at the gate" (co-parenting), "His chair at the table" (widowed).
- **Growth lessons:** 20 for men (feelings beyond anger, listening before fixing, accepting influence, owning whole home jobs, being the bridge with family, asking for help…), 20 for women (soft start-up, asking directly, no without guilt, red flags, money of your own, not shrinking a career…), and 23 for everyone (attachment, repair, 5:1, bids, self-compassion, values, money talks…), five of them for specific situations. Each has the idea, why it works, one thing to try today, words to say, a private question and a coach tip.
- **Check-ups:** a monthly, two-minute check for each situation. Results show what's going well, what needs care first, what to do next and, for harder situations, where to get help.
- **Playbook and 2-2-2-2:** evidence-labelled rules and a tracker for quality time, dates, getaways and holidays.

### Untangle it (for "It's complicated")

People in a complicated relationship don't see Match; they get help getting clear instead. "Untangle it" sits in the same slot on the "For you" card that other situations leave empty, and the complicated check-up links to it.

1. **What kind of complicated:** on and off, never defined, on a break, families won't accept it, they're not free, we want different things, distance.
2. **Eight questions** on what's really happening: do they do what they say, who makes the effort, have you asked what this is (and what did they say), how you feel after time together, respect, the next three years, how long it's been complicated, what friends think.
3. **A path, not a verdict:** "Worth a clear conversation", "Ask once, set a date" or "Time to step back", with what's working, what's weighing on it, numbered next steps with a decide-by date three weeks out, words to say, and the stories and guides for that kind of complicated. No respect, or someone who isn't free for a long time, always leads to stepping back, with helplines. The coach's read comes through the answer cache, and the answers feed the AI help loop.

Content added for it: 6 more questions, 5 guides (families won't accept it, they're not free, different futures, on a break, distance) and 3 stories ("Two surnames", "Next month, he says", "Different clocks").

## 6. The AI help loop

**Signals.** Daily check-ins (mood and note), check-up scores, private answers to questions and lessons, answers to the coach's follow-up questions, and one-tap quick checks.

**Needs.** The coach reads the signals for: crisis, safety, stress, low mood, self-worth, loneliness, worry, fights, feeling distant, heartbreak, grief, family pressure and home load. It reads English and Hinglish, weighs recent and repeated signals more, weighs words on a good day less, and forgets anything older than three weeks.

**The plan.** For the strongest need, the coach picks:
- a tool for right now (calm down, talk it through, find a counsellor),
- a story and a guide on that need's topics, from what fits the member,
- a growth lesson,
- up to three follow-up questions, in the member's own words ("You mentioned overwhelmed. What's one part of it you could put down this week?"),
- a one-tap quick check ("How's your stress compared with yesterday?") that shows whether things are easing,
- nudges, with times,
- topics to lean the whole feed towards.

**Where the member sees it.**
- **Picked for you** on Today and right after a check-in: a line from the coach, two or three picks, the quick check, and "Why am I seeing this?".
- **Your plan:** the picks, the questions written for them, upcoming nudges (with an off switch), the reasons, and controls to pause personal picks or make the coach forget.
- **Talk:** the first suggested question speaks to the strongest need.

**Safety.** If anything reads as a crisis, the plan shows only Tele-MANAS (14416) and emergency (112), with a way to talk to the coach now. No stories, questions or nudges.

**Later, with the model.** The same loop with Claude in place of the rules: it writes new follow-up questions, check-in prompts and notification text, picks nudge times from when each member usually feels low, and drafts new stories and lessons for patterns the library doesn't cover, which a counsellor reviews before they join the library.

## 7. Reusing AI answers

Many members give identical answers to structured questions. The app stores every AI response to structured answers under a fingerprint of those answers. When the next member gives the same answers, or nearly the same with the same context, they get the stored response instantly.

- **What counts as the same:** the same kind of question, the same context (mood band, situation), and the same answers. "Nearly the same" means at least 75% of the answers match.
- **What's never stored:** free text, names or ids. A note like "My boss shouted at me" becomes "work, stress" before it's fingerprinted.
- **The dataset:** the most common answer patterns are written ahead of time: every check-up with all answers fine, every check-up with one area needing care, every mood with each check-in tag. The first member already gets an instant answer.
- **Re-analysis:** every served response is counted. The most-served responses are reviewed and improved first; low-rated ones are rewritten.
- **Where it's used today:** check-in replies, the coach's read on check-up results, and the coach's read on the love profile. Settings › How AI answers are reused shows the dataset, hits and what was newly written.

## 8. Key flows

**First run.** Welcome → phone and code → name → man / woman / prefer not to say → date of birth (auto-dashes or calendar) → where you are, and children → language → privacy promise → Today, already tailored.

**A normal day.** Today → check in (mood, what's behind it, a note) → the coach's reply (from the cache when someone answered the same) and "Picked for you" → a story, a lesson or a calm-down tool → a quick check later in the day.

**Once a month.** "Has anything changed?" on Today → check-in screen → monthly check-up → coach's read, what needs care, next steps, help numbers.

**A crisis.** Any check-in or answer that reads as a crisis → support card with 14416 and 112 replaces all picks, on Today and in Your plan.

**Couples.** A lesson or story → "Share with partner" → it arrives as a learning card in the partner chat, with suggested openers → the two of them talk it through.

## 9. Open questions for the founder

1. Keep "Prefer not to say" for gender, or only man and woman?
2. Should women see a male sample partner in the preview instead of Meera?
3. Should the coach's notifications start as a fixed daily reminder until the model can time them, or wait for the model?

## 10. What to measure

- Check-in streaks and the share of check-ins that lead to opening a pick.
- Quick checks moving from "heavier" to "lighter" over two weeks, per need.
- Cache hit rate and the cost per active member it saves.
- Safety: time from a crisis-flagged check-in to a helpline tap.
- Whether "Why am I seeing this?" is opened, and whether members pause personal picks (a sign picks feel intrusive).

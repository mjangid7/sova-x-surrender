import type { Href } from "expo-router";
import type { Situation } from "@surrender/shared/engine";

/**
 * Monthly check-ups: a few quick questions written for each situation, plus two every
 * person gets. Each answer scores 0 (needs care), 1 (worth watching) or 2 (going well), and
 * a low score points to what to do next. Private, on this device, never a grade.
 */

export interface CheckOption {
  label: string;
  score: 0 | 1 | 2;
}

export interface CheckQuestion {
  id: string;
  /** The area this question looks at, shown on the result. */
  area: string;
  text: string;
  options: [CheckOption, CheckOption, CheckOption];
  /** What to do when this area needs care. */
  advice: string;
  next?: { label: string; href: Href };
}

const three = (good: string, mid: string, low: string): [CheckOption, CheckOption, CheckOption] => [
  { label: good, score: 2 },
  { label: mid, score: 1 },
  { label: low, score: 0 },
];

const calm: Href = "/coach/calm";
const talk: Href = "/coach?mode=talk";
const growth: Href = "/growth";
const counsellors: Href = "/coach/counsellors";
const expectations: Href = "/expectations";

/** The two questions everyone answers, whatever their situation. */
export const everyoneChecks: CheckQuestion[] = [
  {
    id: "all-wellbeing",
    area: "Sleep and stress",
    text: "How have your sleep and stress been this month?",
    options: three("Mostly fine", "Up and down", "Bad most days"),
    advice: "Stress spills into every relationship. Start with sleep and one daily calming habit.",
    next: { label: "Calm down in five steps", href: calm },
  },
  {
    id: "all-support",
    area: "Support",
    text: "Is there someone you can talk to honestly about your life?",
    options: three("Yes, a few people", "One person, sometimes", "Not really"),
    advice:
      "One honest conversation a week protects your health. Reach out to one person this week.",
    next: { label: "Talk it through with Coach", href: talk },
  },
];

export const situationChecks: Record<Situation, CheckQuestion[]> = {
  single: [
    {
      id: "single-content",
      area: "Contentment",
      text: "How do you feel about being single right now?",
      options: three("Happy with it", "Fine, some lonely days", "Mostly unhappy"),
      advice:
        "Lonely days are normal. Plan for them: a standing call, a class, a walk with a friend.",
      next: { label: "Lessons for you", href: growth },
    },
    {
      id: "single-pressure",
      area: "Family pressure",
      text: "How much is family pressure about marriage getting to you?",
      options: three("Hardly at all", "Some, I handle it", "A lot, it's wearing me down"),
      advice: "Prepare one warm, consistent reply, and tell one supportive relative your reasons.",
      next: { label: "Talk it through with Coach", href: talk },
    },
    {
      id: "single-life",
      area: "Your own life",
      text: "Are you doing things you enjoy, or waiting until you're with someone?",
      options: three("Living fully", "Some things on hold", "A lot on hold"),
      advice: "Pick one thing you've postponed 'until later' and start it this month.",
    },
    {
      id: "single-clarity",
      area: "Knowing what you want",
      text: "If someone great appeared, would you know what you're looking for?",
      options: three("Yes, clearly", "Roughly", "Not really"),
      advice: "Write your five non-negotiables. It makes future choices calmer.",
      next: { label: "Your expectations", href: expectations },
    },
  ],
  looking: [
    {
      id: "looking-energy",
      area: "Dating energy",
      text: "How does dating feel right now?",
      options: three("Fun, mostly", "Tiring but okay", "Draining"),
      advice:
        "Cap app time and move good chats to a coffee within a week. Take a break if it drains you.",
      next: { label: "Lessons for you", href: growth },
    },
    {
      id: "looking-safety",
      area: "Safety",
      text: "Do you have a safety routine for first dates?",
      options: three("Always", "Sometimes", "Not really"),
      advice: "Public place, your own ride home, and a friend who knows where you are, every time.",
    },
    {
      id: "looking-rejection",
      area: "Handling rejection",
      text: "When someone ghosts or says no, how long does it stay with you?",
      options: three("A few hours", "A few days", "Much longer"),
      advice: "A no is about fit, not worth. Talk it through instead of replaying it.",
      next: { label: "Talk it through with Coach", href: talk },
    },
    {
      id: "looking-clarity",
      area: "Knowing what you want",
      text: "Do you know what you're looking for, and say it early?",
      options: three("Yes", "I know, but don't say it", "Not sure yet"),
      advice: "Say what you want in your profile or early dates. It saves everyone time.",
      next: { label: "Your expectations", href: expectations },
    },
  ],
  matchmaking: [
    {
      id: "match-voice",
      area: "Your say",
      text: "How much say do you feel you have in choosing your partner?",
      options: three("Full say", "Some, family leads", "Very little"),
      advice:
        "Agree with your family that you'll meet a match a few times before deciding, and that a no is allowed.",
      next: { label: "Talk it through with Coach", href: talk },
    },
    {
      id: "match-questions",
      area: "Real conversations",
      text: "In meetings with matches, do you get to ask what matters to you?",
      options: three("Yes", "A little", "Not really"),
      advice: "Ask for a calmer second meeting, and bring your 'normal Tuesday' questions.",
    },
    {
      id: "match-clarity",
      area: "Your non-negotiables",
      text: "Do you know your non-negotiables, separate from your family's?",
      options: three("Yes", "Mostly", "Not yet"),
      advice: "Write your list, then mark which items are yours and which are your family's.",
      next: { label: "Your expectations", href: expectations },
    },
    {
      id: "match-dowry",
      area: "Dowry and gifts",
      text: "Has anyone raised dowry, or 'gifts' that feel like it?",
      options: three("No", "Hints", "Yes, clearly"),
      advice:
        "Dowry is illegal in India, including when called gifts. Decide your answer now, and walk away if it's demanded.",
    },
  ],
  dating: [
    {
      id: "dating-feel",
      area: "How it feels",
      text: "How do you feel after time with them?",
      options: three("Lighter, happier", "Mixed", "Anxious or drained"),
      advice: "Notice what's making you anxious. Is it them, or old fears? Talk it through.",
      next: { label: "Talk it through with Coach", href: talk },
    },
    {
      id: "dating-clarity",
      area: "Clarity",
      text: "Do you both know what you want this to become?",
      options: three("Yes, we've talked", "We've hinted", "No idea"),
      advice: "Have the 'what are we' talk kindly, sharing your own answer first.",
    },
    {
      id: "dating-self",
      area: "Being yourself",
      text: "Can you say what you like and don't like?",
      options: three("Easily", "Sometimes", "I mostly go along"),
      advice: "Say one small preference this week. It gets easier, and tells you a lot about them.",
    },
    {
      id: "dating-respect",
      area: "Respect",
      text: "Do they respect your no, your time and your friends?",
      options: three("Always", "Mostly", "Not really"),
      advice:
        "Not respecting a no or your friends is an early warning sign. Talk to someone you trust.",
      next: { label: "Lessons for you", href: growth },
    },
  ],
  relationship: [
    {
      id: "rel-close",
      area: "Closeness",
      text: "How close do you feel to your partner lately?",
      options: three("Very close", "Okay", "Distant"),
      advice: "Bring back small daily moments: a question, a message, ten phone-free minutes.",
    },
    {
      id: "rel-future",
      area: "The future",
      text: "Have you talked about where this is going?",
      options: three("Yes, we agree", "Somewhat", "We avoid it"),
      advice: "Ask for one honest talk about the next two years, without an ultimatum.",
      next: { label: "Talk it through with Coach", href: talk },
    },
    {
      id: "rel-fights",
      area: "Fights",
      text: "How do your arguments usually end?",
      options: three("We make up", "They fade, unresolved", "They get worse"),
      advice: "Agree on a repair phrase and a break signal before the next argument.",
      next: { label: "Lessons for you", href: growth },
    },
    {
      id: "rel-families",
      area: "Families",
      text: "Are your families a source of support or stress for you two?",
      options: three("Support", "A bit of both", "Mostly stress"),
      advice: "Decide together first, then each talk to your own family.",
    },
  ],
  complicated: [
    {
      id: "comp-secure",
      area: "Security",
      text: "Do you know where you stand with them?",
      options: three("Yes", "Some days", "Never"),
      advice: "Say once, clearly, what you need, and ask for a clear answer.",
      next: { label: "Untangle it", href: "/untangle" },
    },
    {
      id: "comp-mood",
      area: "Your mood",
      text: "How much does their attention decide your mood?",
      options: three("Not much", "Quite a bit", "Completely"),
      advice: "Put your energy back into friends, sleep and your own plans while you decide.",
    },
    {
      id: "comp-loop",
      area: "The loop",
      text: "Has the same on-and-off pattern repeated?",
      options: three("No", "Once or twice", "Many times"),
      advice: "A pattern that repeats is an answer. Set a short time limit for real change.",
      next: { label: "Untangle it", href: "/untangle" },
    },
    {
      id: "comp-friends",
      area: "Friends' view",
      text: "What do your closest friends think of this relationship?",
      options: three("They're happy for me", "They're unsure", "They're worried"),
      advice: "Friends often see clearly. Ask one of them honestly and listen.",
    },
  ],
  engaged: [
    {
      id: "eng-talks",
      area: "Marriage talks",
      text: "Have you talked about money, home, children and careers?",
      options: three("Most of them", "A few", "Not yet"),
      advice: "Book one evening a week for marriage planning, one topic at a time.",
      next: { label: "Your expectations", href: expectations },
    },
    {
      id: "eng-families",
      area: "Families",
      text: "How are the families handling the wedding?",
      options: three("Smoothly", "Some tension", "A lot of conflict"),
      advice: "Decide as a couple first, then each speak to your own family.",
    },
    {
      id: "eng-us",
      area: "The two of you",
      text: "Do you still get time together that isn't wedding planning?",
      options: three("Yes", "Rarely", "Never"),
      advice: "Protect one evening a week with no wedding talk at all.",
    },
    {
      id: "eng-doubts",
      area: "Doubts",
      text: "Do you have doubts you haven't said out loud?",
      options: three("No", "Small ones", "Big ones"),
      advice: "Doubts are worth saying before the wedding. Talk them through privately first.",
      next: { label: "Talk it through with Coach", href: talk },
    },
  ],
  married: [
    {
      id: "mar-close",
      area: "Closeness",
      text: "How connected do you feel to your spouse right now?",
      options: three("Close", "Okay", "Like flatmates"),
      advice: "Protect one hour a week that's just yours, and answer the small bids for attention.",
      next: { label: "Lessons for you", href: growth },
    },
    {
      id: "mar-load",
      area: "Home load",
      text: "Does the work at home, including the planning, feel fairly shared?",
      options: three("Fair", "Somewhat uneven", "Very uneven"),
      advice: "List the home jobs and agree who owns each, start to finish.",
    },
    {
      id: "mar-fights",
      area: "Fights",
      text: "After an argument, how quickly do you repair?",
      options: three("Same day", "A few days", "We don't really"),
      advice: "Agree a repair phrase and a 20-minute break rule.",
    },
    {
      id: "mar-inlaws",
      area: "In-laws",
      text: "How are things with in-laws?",
      options: three("Good", "Some tension", "A constant strain"),
      advice: "Each partner handles their own family, with decisions made together first.",
      next: { label: "Talk it through with Coach", href: talk },
    },
  ],
  separated: [
    {
      id: "sep-safe",
      area: "Safety",
      text: "Do you feel safe: physically, with money and with your phone?",
      options: three("Yes", "Mostly", "No"),
      advice:
        "Your safety comes first. Tell someone you trust, keep documents safe, and call 112 if you're in danger. Tele-MANAS on 14416 is free for anyone, and women can also call 181.",
    },
    {
      id: "sep-decide",
      area: "Deciding",
      text: "How clear are you about what you want next?",
      options: three("Clear", "Leaning one way", "Completely torn"),
      advice: "Don't decide in a crisis. A counsellor can help you decide how to decide.",
      next: { label: "Find a counsellor", href: counsellors },
    },
    {
      id: "sep-money",
      area: "Money",
      text: "Do you have access to money and know your finances?",
      options: three("Yes", "Partly", "No"),
      advice:
        "List what you own, owe and earn, and keep copies of key papers. Free legal aid is on 15100.",
    },
    {
      id: "sep-support",
      area: "Being heard",
      text: "Is anyone helping you think this through without pushing you?",
      options: three("Yes", "Sort of", "Everyone pushes"),
      advice: "Find one person, or a counsellor, who listens without deciding for you.",
      next: { label: "Talk it through with Coach", href: talk },
    },
  ],
  divorced: [
    {
      id: "div-recovery",
      area: "Recovery",
      text: "How are you doing, compared with three months ago?",
      options: three("Better", "About the same", "Worse"),
      advice: "Recovery takes time. If you're getting worse, talk to a doctor or counsellor.",
      next: { label: "Find a counsellor", href: counsellors },
    },
    {
      id: "div-kindness",
      area: "Self-talk",
      text: "How do you talk to yourself about the divorce?",
      options: three("Kindly", "Mixed", "Harshly"),
      advice: "Answer the harsh voice like a friend would. Self-kindness speeds recovery.",
      next: { label: "Lessons for you", href: growth },
    },
    {
      id: "div-family",
      area: "Family and stigma",
      text: "How are family and friends treating you since the divorce?",
      options: three("Supportive", "Mixed", "Judging"),
      advice:
        "Tell family what helps and what doesn't. Spend more time with people who support you.",
    },
    {
      id: "div-future",
      area: "Looking ahead",
      text: "Do you have things to look forward to?",
      options: three("Yes", "A few", "Not really"),
      advice: "Plan one small thing just for you this month: a trip, a class, a dinner.",
    },
  ],
  widowed: [
    {
      id: "wid-days",
      area: "Getting through the days",
      text: "Are you able to eat, sleep and get through most days?",
      options: three("Mostly", "Some days are very hard", "Hardly at all"),
      advice: "If you can't function for weeks, please see a doctor or call Tele-MANAS on 14416.",
    },
    {
      id: "wid-people",
      area: "People around you",
      text: "Does someone check on you regularly?",
      options: three("Yes", "Now and then", "No one"),
      advice:
        "Ask one or two people to check in weekly. Most people want to help but don't know how.",
      next: { label: "Talk it through with Coach", href: talk },
    },
    {
      id: "wid-pressure",
      area: "Others' expectations",
      text: "Do customs or other people's expectations weigh on you?",
      options: three("Not much", "Some", "A lot"),
      advice: "You can honour the person you lost and still choose how you live.",
    },
    {
      id: "wid-moments",
      area: "Good moments",
      text: "Do you allow yourself good moments without guilt?",
      options: three("Yes", "Sometimes", "Not really"),
      advice: "Good moments are part of grieving, not a betrayal. Let one in this week.",
    },
  ],
};

export function checkupFor(situation: Situation): CheckQuestion[] {
  return [...situationChecks[situation], ...everyoneChecks];
}

export type Answers = Record<string, number>;

export interface AreaResult {
  question: CheckQuestion;
  score: number;
}

/** Areas from most in need of care to going best. */
export function results(situation: Situation, answers: Answers): AreaResult[] {
  return checkupFor(situation)
    .filter((q) => answers[q.id] !== undefined)
    .map((question) => ({ question, score: answers[question.id] ?? 0 }))
    .sort((a, b) => a.score - b.score);
}

/** Areas that need care or watching. */
export const toWork = (list: AreaResult[]) => list.filter((r) => r.score < 2);

export const CHECKUP_DAYS = 30;

export function checkupDue(at: string | undefined, today: string): boolean {
  if (!at) return true;
  return (Date.parse(today) - Date.parse(at)) / 86_400_000 >= CHECKUP_DAYS;
}

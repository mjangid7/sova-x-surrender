import type { IconName } from "@/components/icons";

/**
 * The love profile questionnaire. Every question is a real moment with answers that each
 * mean something different, in three formats: a scenario with four choices, this or that,
 * and a quick "how true is this for us" scale. Together they give an attachment lean, how
 * someone feels loved, how they handle conflict, what money means to them, and five areas
 * of the relationship to compare with a partner.
 */

export type Attachment = "secure" | "anxious" | "avoidant";
export type Language = "acts" | "words" | "time" | "touch" | "gifts";
export type Conflict = "direct" | "reflective" | "avoiding";
export type MoneyStyle = "security" | "memories" | "family" | "freedom";

export interface Option {
  id: string;
  label: string;
  detail?: string;
  icon?: IconName;
  color?: string;
  attachment?: Attachment;
  language?: Language;
  conflict?: Conflict;
  money?: MoneyStyle;
}

export type Question =
  | { id: string; kind: "scenario"; topic: string; text: string; options: Option[] }
  | { id: string; kind: "pair"; topic: string; text: string; options: [Option, Option] }
  | { id: string; kind: "scale"; topic: string; text: string; area: number };

const gold = "#D4AF37";
const rose = "#E8998D";
const jade = "#7CC6A6";
const sky = "#9FB4F0";

export const areas = ["Honesty", "Growth", "Life pace", "Home load", "Making up"];

export const questions: Question[] = [
  {
    id: "quiet",
    kind: "scenario",
    topic: "Closeness",
    text: "It's a normal workday. Your partner hasn't replied for six hours. You…",
    options: [
      {
        id: "busy",
        label: "Assume they're busy",
        detail: "They'll reply when they can",
        icon: "clock",
        color: jade,
        attachment: "secure",
      },
      {
        id: "lastseen",
        label: "Check their last seen, twice",
        detail: "Something feels off",
        icon: "chat",
        color: rose,
        attachment: "anxious",
      },
      {
        id: "quiet",
        label: "Enjoy the quiet",
        detail: "Space is nice",
        icon: "moon",
        color: sky,
        attachment: "avoidant",
      },
      {
        id: "meme",
        label: "Send a meme and carry on",
        detail: "Light touch, no worry",
        icon: "sparkle",
        color: gold,
        attachment: "secure",
      },
    ],
  },
  {
    id: "late-fight",
    kind: "scenario",
    topic: "Conflict",
    text: "It's 11 pm, you're mid-argument and nothing is solved. You'd rather…",
    options: [
      {
        id: "tonight",
        label: "Sort it out tonight",
        detail: "However long it takes",
        icon: "flame",
        color: rose,
        conflict: "direct",
      },
      {
        id: "breakfast",
        label: "Sleep on it",
        detail: "Talk at breakfast",
        icon: "moon",
        color: sky,
        conflict: "reflective",
      },
      {
        id: "drop",
        label: "Drop it and move on",
        detail: "Hope it passes",
        icon: "wind",
        color: gold,
        conflict: "avoiding",
      },
      {
        id: "hug",
        label: "A hug first, talk later",
        detail: "Closeness before words",
        icon: "heart",
        color: jade,
        conflict: "reflective",
        language: "touch",
      },
    ],
  },
  {
    id: "rough-week",
    kind: "pair",
    topic: "Feeling loved",
    text: "It's been a rough week. Which would mean more?",
    options: [
      {
        id: "note",
        label: "A handwritten note in your bag",
        detail: "Words you can keep",
        icon: "letter",
        color: rose,
        language: "words",
      },
      {
        id: "tap",
        label: "The leaking tap, fixed without asking",
        detail: "Care you can see",
        icon: "wrench",
        color: gold,
        language: "acts",
      },
    ],
  },
  {
    id: "weekend-away",
    kind: "scenario",
    topic: "Closeness",
    text: "Your partner wants a weekend away with old college friends. You…",
    options: [
      {
        id: "fun",
        label: "Say have fun, and mean it",
        icon: "sun",
        color: jade,
        attachment: "secure",
      },
      {
        id: "left-out",
        label: "Feel left out and a bit uneasy",
        icon: "people",
        color: rose,
        attachment: "anxious",
      },
      {
        id: "own",
        label: "Happily plan your own weekend",
        icon: "compass",
        color: sky,
        attachment: "avoidant",
      },
      {
        id: "meet",
        label: "Ask to meet the friends sometime",
        icon: "family",
        color: gold,
        attachment: "secure",
      },
    ],
  },
  {
    id: "birthday",
    kind: "pair",
    topic: "Feeling loved",
    text: "Your birthday. Which would you pick?",
    options: [
      {
        id: "day",
        label: "A whole day together, phones off",
        detail: "Time, all of it",
        icon: "sun",
        color: gold,
        language: "time",
      },
      {
        id: "gift",
        label: "A surprise they clearly thought about",
        detail: "Proof they listen",
        icon: "sparkle",
        color: rose,
        language: "gifts",
      },
    ],
  },
  {
    id: "salary",
    kind: "scenario",
    topic: "Money",
    text: "Your first salaries are in. After bills, ₹40,000 is left. What feels right?",
    options: [
      {
        id: "home",
        label: "Save it for our own home",
        detail: "Security first",
        icon: "home",
        color: jade,
        money: "security",
      },
      {
        id: "trip",
        label: "A weekend away, just us",
        detail: "Memories now",
        icon: "trip",
        color: rose,
        money: "memories",
      },
      {
        id: "parents",
        label: "Send some to our parents",
        detail: "Family comes with us",
        icon: "family",
        color: gold,
        money: "family",
      },
      {
        id: "own",
        label: "Each keeps their own share",
        detail: "Freedom matters",
        icon: "wallet",
        color: sky,
        money: "freedom",
      },
    ],
  },
  {
    id: "welcome",
    kind: "pair",
    topic: "Feeling loved",
    text: "You walk in after a long day. The best welcome is…",
    options: [
      {
        id: "hug",
        label: "A long hug at the door",
        detail: "Before any words",
        icon: "heart",
        color: rose,
        language: "touch",
      },
      {
        id: "listen",
        label: "“Tell me about your day”",
        detail: "And real listening",
        icon: "chat",
        color: gold,
        language: "time",
      },
    ],
  },
  {
    id: "whats-wrong",
    kind: "scenario",
    topic: "Conflict",
    text: "You're upset and your partner asks, “What's wrong?” You…",
    options: [
      {
        id: "straight",
        label: "Tell them straight",
        icon: "chat",
        color: jade,
        attachment: "secure",
        conflict: "direct",
      },
      {
        id: "nothing-ask",
        label: "Say “nothing”, hoping they ask again",
        icon: "clock",
        color: rose,
        attachment: "anxious",
        conflict: "avoiding",
      },
      {
        id: "nothing-leave",
        label: "Say “nothing” and mean leave me be",
        icon: "moon",
        color: sky,
        attachment: "avoidant",
        conflict: "avoiding",
      },
      {
        id: "later",
        label: "Ask for a little time, then talk",
        icon: "wind",
        color: gold,
        attachment: "secure",
        conflict: "reflective",
      },
    ],
  },
  {
    id: "thanks",
    kind: "pair",
    topic: "Feeling loved",
    text: "Your partner wants to say thank you. Which would you rather?",
    options: [
      {
        id: "said",
        label: "Hear exactly what they appreciated",
        detail: "Specific words",
        icon: "quote",
        color: gold,
        language: "words",
      },
      {
        id: "done",
        label: "Wake up to chai already made",
        detail: "A small act",
        icon: "sun",
        color: jade,
        language: "acts",
      },
    ],
  },
  {
    id: "honesty",
    kind: "scale",
    topic: "You two",
    text: "We can tell each other hard truths without a fight.",
    area: 0,
  },
  {
    id: "growth",
    kind: "scale",
    topic: "You two",
    text: "We push each other to grow, gently.",
    area: 1,
  },
  {
    id: "pace",
    kind: "scale",
    topic: "You two",
    text: "We want the same pace in life: career, marriage, children.",
    area: 2,
  },
  {
    id: "load",
    kind: "scale",
    topic: "You two",
    text: "The work at home feels fair to both of us.",
    area: 3,
  },
  {
    id: "repair",
    kind: "scale",
    topic: "You two",
    text: "After a fight, we make up well.",
    area: 4,
  },
];

export const scaleLabels = ["Not us", "Rarely", "Sometimes", "Mostly", "So us"];

export type Answers = Record<string, string | number>;

function top<T extends string>(values: (T | undefined)[], fallback: T): T {
  const counts = new Map<T, number>();
  for (const v of values) if (v) counts.set(v, (counts.get(v) ?? 0) + 1);
  let best = fallback;
  let n = 0;
  for (const [v, c] of counts) if (c > n) [best, n] = [v, c];
  return best;
}

export interface Profile {
  attachment: Attachment;
  language: Language;
  conflict: Conflict;
  money: MoneyStyle;
  /** Five areas, 0 to 1. */
  areas: number[];
}

export function profileFrom(answers: Answers): Profile {
  const chosen: Option[] = [];
  const areaValues = areas.map(() => 0.5);
  for (const q of questions) {
    const a = answers[q.id];
    if (q.kind === "scale") {
      if (typeof a === "number") areaValues[q.area] = (a + 1) / 5;
    } else {
      const o = q.options.find((x) => x.id === a);
      if (o) chosen.push(o);
    }
  }
  return {
    attachment: top(
      chosen.map((o) => o.attachment),
      "secure",
    ),
    language: top(
      chosen.map((o) => o.language),
      "time",
    ),
    conflict: top(
      chosen.map((o) => o.conflict),
      "reflective",
    ),
    money: top(
      chosen.map((o) => o.money),
      "security",
    ),
    areas: areaValues,
  };
}

export const archetypes: Record<Language, { name: string; line: string; color: string }> = {
  acts: { name: "The Quiet Builder", line: "Love, shown in what you do.", color: gold },
  words: { name: "The Warm Voice", line: "Love, said out loud.", color: rose },
  time: { name: "The Present One", line: "Love is attention, undivided.", color: jade },
  touch: { name: "The Close Holder", line: "Love you can feel.", color: rose },
  gifts: { name: "The Thoughtful Giver", line: "Love that remembers.", color: sky },
};

export const attachmentChip: Record<Attachment, string> = {
  secure: "Steady when close",
  anxious: "Needs reassurance",
  avoidant: "Needs room to breathe",
};
export const conflictChip: Record<Conflict, string> = {
  direct: "Talks it out now",
  reflective: "Needs time to find words",
  avoiding: "Tends to go quiet",
};
export const moneyChip: Record<MoneyStyle, string> = {
  security: "Money means security",
  memories: "Money means memories",
  family: "Money means family",
  freedom: "Money means freedom",
};

export const languageWords: Record<Language, string> = {
  acts: "things done for them",
  words: "words of appreciation",
  time: "time together, undivided",
  touch: "touch and closeness",
  gifts: "thoughtful surprises",
};

/** The sample partner the preview compares against. */
export const partnerProfile: Profile = {
  attachment: "anxious",
  language: "time",
  conflict: "reflective",
  money: "family",
  areas: [0.85, 0.9, 0.6, 0.8, 0.75],
};

/** One concrete thing to try, from the biggest difference between two profiles. */
export function oneThing(me: Profile, partner: Profile, name: string): string {
  if (me.language !== partner.language)
    return `You show love through ${languageWords[me.language]}. ${name} feels it most through ${languageWords[partner.language]}. Try that tonight.`;
  let gap = 0;
  let at = 0;
  me.areas.forEach((v, i) => {
    const d = Math.abs(v - (partner.areas[i] ?? v));
    if (d > gap) [gap, at] = [d, i];
  });
  return `You see “${areas[at]}” differently. Ask ${name} what it looks like to them, and just listen.`;
}

/** Lines for the shareable "how to love me" manual. */
export const manual: Record<string, string> = {
  secure: "Tell me plainly what's going on. I can take it.",
  anxious: "If you need space, tell me it's space, not distance, and when you'll be back.",
  avoidant: "Give me an hour before we talk it through. I will come back to it.",
  acts: "Taking one thing off my list says “I love you” louder than words.",
  words: "Say thank you out loud, and say what for. I notice.",
  time: "Twenty minutes with your phone away matters more than a big plan.",
  touch: "A hand on my shoulder when I'm stressed helps more than advice.",
  gifts: "Small things that show you were thinking of me mean a lot.",
  direct: "I raise things quickly. It isn't an attack, I just don't like it to fester.",
  reflective: "I need a little time to find my words. Ask me again after dinner.",
  avoiding: "I may say “it's fine” when it isn't. Ask me twice, gently.",
};

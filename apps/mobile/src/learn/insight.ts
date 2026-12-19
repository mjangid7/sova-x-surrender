import { hash, type Topic } from "@surrender/shared/engine";

/**
 * The help loop: what the member tells us becomes signals, signals become needs, and needs
 * pick what to show and what to ask next.
 *
 *   check-ins, check-up answers, private answers, quick checks
 *     → read()  : needs, each with how strong it is and the evidence for it
 *     → plan()  : stories, lessons, a guide, a tool, follow-up questions, a quick check,
 *                 nudges, and support when it's serious
 *
 * Today `rulesModel` stands in for the AI: keyword and score rules on the device. The
 * server model replaces it behind the same `InsightModel` contract, and can then write
 * new questions, check-ins, stories and notifications instead of picking from templates.
 * Screens never name a need; they only show what was picked, with an optional "why".
 */

export const needs = [
  "crisis",
  "safety",
  "stress",
  "lowMood",
  "selfWorth",
  "loneliness",
  "anxiety",
  "conflict",
  "disconnection",
  "heartbreak",
  "grief",
  "pressure",
  "homeLoad",
] as const;
export type NeedId = (typeof needs)[number];

export interface Signal {
  /** YYYY-MM-DD */
  day: string;
  source: "checkin" | "checkup" | "answer" | "quick";
  /** Free text the member wrote, if any. */
  text?: string | null | undefined;
  /** Check-in mood 1–5. */
  mood?: number | undefined;
  /** A check-up or quick-check question id and its score (0 needs care … 2 fine). */
  question?: string | undefined;
  score?: number | undefined;
  /** For quick checks: the need it was asking about. */
  need?: NeedId | undefined;
}

export interface Need {
  id: NeedId;
  /** Higher is stronger. */
  weight: number;
  /** Plain reasons, shown only under "Why am I seeing this?". */
  evidence: string[];
  /** Easing, steady or growing, from the last quick checks. */
  trend: "easing" | "steady" | "growing";
}

export interface NeedInfo {
  /** Private, plain words for "Why am I seeing this?". Never a diagnosis. */
  plain: string;
  topics: Topic[];
  /** Growth lesson ids that help, best first. */
  lessons: string[];
  /** A tool screen; `href` is an app route and `icon` an icon name (kept as plain strings so
   * the server-side agent can read this file too). */
  tool?: { label: string; href: string; icon: string };
  /** Words that suggest this need, English and Hinglish. */
  words: string[];
  /** Follow-up questions; {thing} is filled with what the member mentioned. */
  followUps: string[];
  /** A one-tap quick check to see whether it's easing. Options score 2, 1, 0. */
  quick: { text: string; options: [string, string, string] };
  /** Notification previews. */
  nudges: { time: string; text: string }[];
  /** A short opening line from the coach. */
  opener: string;
}

const calm = { label: "Calm down in five steps", href: "/coach/calm", icon: "wind" } as const;
const talk = { label: "Talk it through", href: "/coach?mode=talk", icon: "chat" } as const;

export const needInfo: Record<NeedId, NeedInfo> = {
  crisis: {
    plain: "Something you wrote sounded like you might be in a very dark place",
    topics: ["wellbeing"],
    lessons: [],
    words: [
      "kill myself",
      "end it all",
      "end my life",
      "suicide",
      "don't want to live",
      "dont want to live",
      "no reason to live",
      "hurt myself",
      "marna chahta",
      "marna chahti",
      "jeena nahi",
    ],
    followUps: [],
    quick: { text: "Are you safe right now?", options: ["Yes", "Not sure", "No"] },
    nudges: [],
    opener: "You don't have to carry this alone. Please talk to someone right now.",
  },
  safety: {
    plain: "You mentioned feeling unsafe, controlled or hurt by someone",
    topics: ["safety"],
    lessons: ["w-red-flags", "m-anger-not-control", "e-decide-slowly"],
    tool: { label: "Find a counsellor", href: "/coach/counsellors", icon: "shield" },
    words: [
      "hit me",
      "hits me",
      "slapped",
      "unsafe",
      "scared of him",
      "scared of her",
      "threaten",
      "maarta",
      "maarti",
      "checks my phone",
      "controls my money",
      "not allowed to",
    ],
    followUps: ["Is there one person you could tell what's happening, this week?"],
    quick: { text: "Do you feel safe at home today?", options: ["Yes", "Mostly", "No"] },
    nudges: [
      {
        time: "Tomorrow, 10:00",
        text: "Checking in. If you ever feel unsafe, 112 and Tele-MANAS on 14416 are always there.",
      },
    ],
    opener: "Your safety comes first. Here's what can help, and who to call.",
  },
  stress: {
    plain: "You've mentioned stress, pressure or exhaustion",
    topics: ["wellbeing"],
    lessons: ["e-rested-heads", "m-ask-for-help", "e-self-compassion", "m-worth-beyond-salary"],
    tool: calm,
    words: [
      "stress",
      "stressed",
      "tension",
      "pressure",
      "overwhelmed",
      "burnt out",
      "burned out",
      "burnout",
      "exhausted",
      "tired",
      "thak",
      "deadline",
      "too much",
      "work",
      "boss",
      "office",
      "sleep",
    ],
    followUps: [
      "You mentioned {thing}. What's one part of it you could put down this week?",
      "When did you last have an hour that was only yours?",
      "What would make tomorrow ten percent lighter?",
    ],
    quick: {
      text: "How's your stress compared with yesterday?",
      options: ["Lighter", "About the same", "Heavier"],
    },
    nudges: [
      { time: "Tonight, 21:30", text: "Two slow minutes before bed? Your phone can wait." },
      { time: "Tomorrow, 13:00", text: "Lunch away from the screen today. Just ten minutes." },
    ],
    opener: "It sounds like a lot is on you right now. Let's make today a little lighter.",
  },
  lowMood: {
    plain: "You seem to have been feeling low lately",
    topics: ["wellbeing", "self"],
    lessons: ["e-self-compassion", "m-ask-for-help", "w-anger-is-info", "m-name-the-feeling"],
    tool: talk,
    words: [
      "sad",
      "low",
      "down",
      "empty",
      "crying",
      "cry",
      "hopeless",
      "numb",
      "depressed",
      "udaas",
      "dukhi",
      "rona",
    ],
    followUps: [
      "What's one small thing that has made a bad day a bit better before?",
      "Who is one person you could tell how you've really been?",
    ],
    quick: { text: "How's your mood today?", options: ["Better", "Same", "Worse"] },
    nudges: [
      { time: "Tomorrow, 09:00", text: "Morning. Ten minutes of daylight before your phone?" },
      { time: "Tomorrow, 19:00", text: "How are you, really? A two-minute check-in is waiting." },
    ],
    opener: "Low days happen, and you don't have to fix them all at once.",
  },
  selfWorth: {
    plain: "You've been hard on yourself in what you wrote",
    topics: ["self"],
    lessons: [
      "e-self-compassion",
      "w-self-worth",
      "m-worth-beyond-salary",
      "e-know-yourself",
      "e-single-on-purpose",
    ],
    words: [
      "not good enough",
      "worthless",
      "ugly",
      "hate myself",
      "failure",
      "failed",
      "loser",
      "nobody wants",
      "no one wants",
      "not enough",
      "behind everyone",
      "compare",
    ],
    followUps: [
      "What would you say to a friend who told you what you told me?",
      "Name one thing you did this week that you're quietly proud of.",
    ],
    quick: {
      text: "How kindly have you talked to yourself today?",
      options: ["Kindly", "Mixed", "Harshly"],
    },
    nudges: [
      { time: "Tomorrow, 08:30", text: "One kind sentence to yourself before the day starts." },
    ],
    opener: "You deserve the kindness you'd give a friend. Let's start there.",
  },
  loneliness: {
    plain: "You've mentioned feeling alone or missing people",
    topics: ["friends"],
    lessons: ["e-friends-matter", "m-friends", "w-friendships", "e-single-on-purpose"],
    words: [
      "lonely",
      "alone",
      "no friends",
      "nobody to talk",
      "no one to talk",
      "isolated",
      "akela",
      "akeli",
      "miss my friends",
    ],
    followUps: [
      "Who's one person you've been meaning to call?",
      "Where could you be around people this week, even quietly?",
    ],
    quick: { text: "Did you talk to someone you like today?", options: ["Yes", "A little", "No"] },
    nudges: [
      {
        time: "Saturday, 11:00",
        text: "A good morning to call an old friend. Five minutes is enough.",
      },
    ],
    opener: "Feeling alone is heavy. One small connection this week can shift it.",
  },
  anxiety: {
    plain: "You've mentioned worry or overthinking",
    topics: ["attachment", "wellbeing"],
    lessons: ["e-attachment", "w-withdraw-not-uncaring", "e-self-compassion"],
    tool: calm,
    words: [
      "anxious",
      "anxiety",
      "worried",
      "worry",
      "overthinking",
      "overthink",
      "panic",
      "not replying",
      "left on read",
      "ghost",
      "insecure",
      "darr",
      "ghabrahat",
    ],
    followUps: [
      "What's the story your mind is telling you, and what do you actually know?",
      "What would help you feel steady while you wait?",
    ],
    quick: { text: "How loud is the worry today?", options: ["Quiet", "Some", "Loud"] },
    nudges: [
      {
        time: "Tonight, 22:00",
        text: "Write the worry down, then close the notebook. It'll keep till morning.",
      },
    ],
    opener: "Worry tells convincing stories. Let's check them gently.",
  },
  conflict: {
    plain: "You've mentioned fights or arguments",
    topics: ["conflict", "communication"],
    lessons: [
      "e-repair",
      "m-flooding-break",
      "w-soft-startup",
      "m-apologise-well",
      "e-five-to-one",
      "w-withdraw-not-uncaring",
    ],
    tool: talk,
    words: [
      "fight",
      "fighting",
      "argue",
      "argument",
      "angry",
      "shouted",
      "yelled",
      "ladai",
      "jhagda",
      "gussa",
      "silent treatment",
    ],
    followUps: [
      "What was the last fight really about, underneath?",
      "What's one repair you could offer today?",
    ],
    quick: { text: "How are things between you two today?", options: ["Good", "Tense", "Bad"] },
    nudges: [{ time: "Tonight, 20:00", text: "A small repair before bed: 'Can we start over?'" }],
    opener: "Every couple fights. What matters is finding the way back.",
  },
  disconnection: {
    plain: "You've said you feel distant from your partner",
    topics: ["intimacy", "communication"],
    lessons: ["e-turn-toward", "m-small-bids", "e-new-together", "e-phones", "e-gratitude"],
    words: [
      "distant",
      "flatmates",
      "roommates",
      "no time together",
      "don't talk",
      "dont talk",
      "drifting",
      "boring",
      "no spark",
    ],
    followUps: [
      "When did you two last laugh together, and what were you doing?",
      "What's one small bid you could answer today?",
    ],
    quick: {
      text: "Did you have a good moment together today?",
      options: ["Yes", "Sort of", "No"],
    },
    nudges: [{ time: "Tonight, 20:30", text: "Phones face down for dinner tonight?" }],
    opener: "Closeness comes back in small moments. Let's find one today.",
  },
  heartbreak: {
    plain: "You've mentioned a breakup, rejection or someone you miss",
    topics: ["breakup"],
    lessons: [
      "e-heartbreak",
      "m-starting-again",
      "w-starting-again",
      "m-rejection",
      "e-self-compassion",
    ],
    words: [
      "breakup",
      "broke up",
      "break up",
      "ex ",
      "my ex",
      "dumped",
      "rejected",
      "ghosted",
      "heartbroken",
      "miss him",
      "miss her",
      "divorce",
    ],
    followUps: [
      "What part of you do you want back, now that it's over?",
      "What helps most on the hardest evenings?",
    ],
    quick: {
      text: "How much did they cross your mind today?",
      options: ["A little", "Often", "All day"],
    },
    nudges: [
      {
        time: "Tonight, 21:00",
        text: "Hard evening? Mute their profile and call a friend instead.",
      },
    ],
    opener: "It hurts because it mattered. Healing has a pace, and you're on it.",
  },
  grief: {
    plain: "You've mentioned a loss",
    topics: ["wellbeing"],
    lessons: ["e-grief-waves", "e-self-compassion", "e-friends-matter"],
    words: [
      "passed away",
      "died",
      "death",
      "funeral",
      "lost my",
      "grief",
      "grieving",
      "miss him so",
      "miss her so",
    ],
    followUps: ["What has helped you through the hardest hours, even a little?"],
    quick: { text: "How was today, in waves?", options: ["Gentle", "Up and down", "Very hard"] },
    nudges: [
      { time: "Sunday, 10:00", text: "A gentle Sunday. Is there someone you'd like to see?" },
    ],
    opener: "There's no right way to grieve. Go gently today.",
  },
  pressure: {
    plain: "You've mentioned pressure from family or others",
    topics: ["family", "inlaws"],
    lessons: [
      "w-timeline-yours",
      "e-family-team",
      "m-team-with-family",
      "w-in-laws-terms",
      "w-no-without-guilt",
    ],
    words: [
      "family pressure",
      "parents",
      "mummy",
      "papa",
      "relatives",
      "aunty",
      "aunties",
      "in-laws",
      "in laws",
      "sasural",
      "saas",
      "shaadi",
      "marriage pressure",
      "when will you marry",
    ],
    followUps: [
      "What do you want your family to understand that they don't yet?",
      "Which expectation is theirs, and which is yours?",
    ],
    quick: {
      text: "How much did family pressure get to you today?",
      options: ["Not much", "Some", "A lot"],
    },
    nudges: [
      { time: "Before the weekend", text: "Family visit coming up? Have one warm line ready." },
    ],
    opener: "You can love your family and still keep your own timeline.",
  },
  homeLoad: {
    plain: "You've mentioned carrying too much at home",
    topics: ["home"],
    lessons: ["m-mental-load", "w-home-load-before", "w-hand-over-whole", "w-new-mother-help"],
    words: [
      "housework",
      "chores",
      "cooking",
      "cleaning",
      "everything at home",
      "all the work",
      "kids all day",
      "no help",
      "ghar ka kaam",
    ],
    followUps: ["Which home job would you most like to hand over, completely?"],
    quick: { text: "Did the home load feel fair today?", options: ["Fair", "Uneven", "All on me"] },
    nudges: [
      { time: "Sunday, 18:00", text: "Ten minutes this Sunday to split next week's home jobs?" },
    ],
    opener: "Running a home is real work. It should be shared work.",
  },
};

/** Check-up and check-in questions mapped to the needs they speak to. */
const questionNeeds: Record<string, NeedId[]> = {
  "all-wellbeing": ["stress"],
  "all-support": ["loneliness"],
  "single-content": ["loneliness"],
  "single-pressure": ["pressure"],
  "single-life": ["selfWorth"],
  "looking-energy": ["stress"],
  "looking-safety": ["safety"],
  "looking-rejection": ["selfWorth", "heartbreak"],
  "match-voice": ["pressure"],
  "match-dowry": ["safety", "pressure"],
  "dating-feel": ["anxiety"],
  "dating-self": ["selfWorth"],
  "dating-respect": ["safety"],
  "rel-close": ["disconnection"],
  "rel-fights": ["conflict"],
  "rel-families": ["pressure"],
  "comp-secure": ["anxiety"],
  "comp-mood": ["anxiety", "selfWorth"],
  "comp-loop": ["heartbreak"],
  "eng-families": ["pressure"],
  "eng-us": ["disconnection"],
  "eng-doubts": ["anxiety"],
  "mar-close": ["disconnection"],
  "mar-load": ["homeLoad"],
  "mar-fights": ["conflict"],
  "mar-inlaws": ["pressure"],
  "sep-safe": ["safety"],
  "sep-decide": ["stress"],
  "sep-support": ["loneliness"],
  "div-recovery": ["heartbreak", "lowMood"],
  "div-kindness": ["selfWorth"],
  "div-family": ["pressure"],
  "div-future": ["lowMood"],
  "wid-days": ["grief", "lowMood"],
  "wid-people": ["loneliness"],
  "wid-pressure": ["pressure"],
  "wid-moments": ["grief"],
  "un-consistent": ["anxiety"],
  "un-mutual": ["selfWorth"],
  "un-clarity": ["anxiety"],
  "un-feeling": ["anxiety", "lowMood"],
  "un-respect": ["safety"],
  "un-time": ["heartbreak"],
  "un-friends": ["anxiety"],
};

/** Signals older than this stop counting. */
const WINDOW_DAYS = 21;
const daysAgo = (day: string, today: string) =>
  Math.round((Date.parse(today) - Date.parse(day)) / 86_400_000);

/** The first matching word in a text, for "you mentioned {thing}". */
function matched(text: string, words: readonly string[]): string[] {
  const t = ` ${text.toLowerCase()} `;
  return words.filter((w) => t.includes(w));
}

const sourceName: Record<Signal["source"], string> = {
  checkin: "a check-in",
  checkup: "your check-up",
  answer: "one of your answers",
  quick: "a quick check",
};

export interface Reading {
  needs: Need[];
  /** Words the member used, by need, for filling follow-up questions. */
  mentioned: Partial<Record<NeedId, string>>;
}

/** Signals to needs. Pure, so the server model can be tested against the same cases. */
export function read(signals: readonly Signal[], today: string): Reading {
  const acc = new Map<NeedId, { weight: number; evidence: string[]; quick: number[] }>();
  const mentioned: Partial<Record<NeedId, string>> = {};
  const add = (id: NeedId, weight: number, why?: string) => {
    const n = acc.get(id) ?? { weight: 0, evidence: [], quick: [] };
    n.weight += weight;
    if (why && !n.evidence.includes(why)) n.evidence.push(why);
    acc.set(id, n);
  };

  const recent = signals.filter((s) => daysAgo(s.day, today) <= WINDOW_DAYS);
  for (const s of recent) {
    // Recent signals count more; words on a good day count less, except for safety.
    const fresh = daysAgo(s.day, today) <= 7 ? 1 : 0.5;
    const good = s.mood !== undefined && s.mood >= 4 ? 0.3 : 1;
    if (s.text)
      for (const id of needs) {
        const words = matched(s.text, needInfo[id].words);
        const word = words[0]?.trim();
        if (!word) continue;
        mentioned[id] ??= word;
        const serious = id === "crisis" || id === "safety";
        // More matching words mean a clearer signal; what was said today counts most.
        const clarity = 1 + Math.min(words.length - 1, 2) * 0.6;
        const now = daysAgo(s.day, today) === 0 && good === 1 ? 1.5 : 1;
        add(
          id,
          (id === "crisis" ? 100 : 3) * clarity * now * fresh * (serious ? 1 : good),
          `In ${sourceName[s.source]} you mentioned “${word}”`,
        );
      }
    if (s.question && s.score !== undefined && s.source === "checkup")
      for (const id of questionNeeds[s.question] ?? [])
        if (s.score < 2)
          add(
            id,
            (s.score === 0 ? 3 : 1) * fresh,
            `Your check-up showed this ${s.score === 0 ? "needs care" : "is worth watching"}`,
          );
    if (s.source === "quick" && s.need && s.score !== undefined) {
      add(s.need, s.score === 0 ? 2 : s.score === 1 ? 0.5 : -2);
      acc.get(s.need)?.quick.push(s.score);
    }
  }

  const moods = recent
    .filter((s) => s.mood !== undefined && daysAgo(s.day, today) <= 7)
    .map((s) => s.mood as number);
  const low = moods.filter((m) => m <= 2).length;
  if (low >= 2 || (moods.length === 1 && low === 1))
    add("lowMood", low * 1.5, `Your mood was low on ${low} of your last ${moods.length} check-ins`);
  if (low >= 5) add("lowMood", 4, "Low most days this week");

  const out: Need[] = [...acc.entries()]
    .filter(([, n]) => n.weight > 0.9)
    .map(([id, n]) => {
      const last = n.quick.slice(-2);
      const trend: Need["trend"] =
        last.length === 2 && (last[1] ?? 0) > (last[0] ?? 0)
          ? "easing"
          : last.length === 2 && (last[1] ?? 0) < (last[0] ?? 0)
            ? "growing"
            : "steady";
      return { id, weight: n.weight, evidence: n.evidence.slice(0, 3), trend };
    })
    .sort((a, b) => b.weight - a.weight);
  return { needs: out, mentioned };
}

export interface Candidate {
  id: string;
  topic: Topic;
}

export interface PlanInput<S extends Candidate, G extends Candidate> {
  reading: Reading;
  day: string;
  /** Stories, guides and lessons the member can see, best fit first. */
  stories: readonly S[];
  guides: readonly G[];
  lessonIds: readonly string[];
  seen?: readonly string[];
}

export interface Plan<S, G> {
  /** The strongest need; null when nothing stands out (the generic feed is used). */
  focus: Need | null;
  crisis: boolean;
  opener: string | null;
  story?: S | undefined;
  guide?: G | undefined;
  lessonId?: string | undefined;
  tool?: NeedInfo["tool"];
  /** "AI-written" follow-up questions, for the member's own words. */
  followUps: { id: string; text: string; need: NeedId }[];
  quick: { need: NeedId; text: string; options: [string, string, string] } | null;
  nudges: { time: string; text: string }[];
  /** Topics to lean the whole feed towards. */
  boost: Topic[];
}

/** Needs to a plan: what to show and ask today. */
export function plan<S extends Candidate, G extends Candidate>(input: PlanInput<S, G>): Plan<S, G> {
  const { reading, day, seen = [] } = input;
  const top = reading.needs[0] ?? null;
  const crisis = top?.id === "crisis";
  if (!top)
    return {
      focus: null,
      crisis: false,
      opener: null,
      followUps: [],
      quick: null,
      nudges: [],
      boost: [],
    };
  const info = needInfo[top.id];
  // In a crisis the only thing to show is support: no picks, questions or nudges.
  if (crisis)
    return {
      focus: top,
      crisis,
      opener: info.opener,
      followUps: [],
      quick: null,
      nudges: [],
      boost: [],
    };
  const second = reading.needs[1];
  const topics = [...info.topics, ...(second ? needInfo[second.id].topics : [])];
  const pick = <T extends Candidate>(items: readonly T[]) => {
    const fit = items.filter((i) => info.topics.includes(i.topic));
    const fresh = fit.filter((i) => !seen.includes(i.id));
    const pool = fresh.length ? fresh : fit;
    return pool.length ? pool[hash(`${day}:${top.id}`) % Math.min(pool.length, 3)] : undefined;
  };
  // A question that quotes the member's own word only appears when there is one.
  const usable = [top, ...(second ? [second] : [])].flatMap((n) =>
    needInfo[n.id].followUps.flatMap((text, i) => {
      const word = reading.mentioned[n.id];
      if (text.includes("{thing}") && !word) return [];
      return [{ id: `fu-${n.id}-${i}`, need: n.id, text: text.replace("{thing}", word ?? "") }];
    }),
  );
  return {
    focus: top,
    crisis,
    opener: info.opener,
    story: crisis ? undefined : pick(input.stories),
    guide: crisis ? undefined : pick(input.guides),
    lessonId: info.lessons.find((id) => input.lessonIds.includes(id)),
    tool: info.tool,
    followUps: usable.slice(0, 3),
    quick: { need: top.id, ...info.quick },
    nudges: reading.needs
      .slice(0, 2)
      .flatMap((n) => needInfo[n.id].nudges)
      .slice(0, 3),
    boost: [...new Set(topics)],
  };
}

/** Starters for Talk that speak to the strongest need. */
export function needStarters(reading: Reading): string[] {
  const top = reading.needs[0];
  if (!top || top.id === "crisis") return [];
  const map: Partial<Record<NeedId, string>> = {
    stress: "I'm stressed and I don't know where to start.",
    lowMood: "I've been feeling low for a while.",
    selfWorth: "I keep feeling like I'm not good enough.",
    loneliness: "I feel lonely lately.",
    anxiety: "I can't stop overthinking.",
    conflict: "We keep fighting about the same thing.",
    disconnection: "We feel distant lately.",
    heartbreak: "I can't stop thinking about them.",
    grief: "I'm grieving and it comes in waves.",
    pressure: "My family's pressure is getting to me.",
    homeLoad: "I'm carrying everything at home.",
    safety: "I don't feel safe with someone close to me.",
  };
  return map[top.id] ? [map[top.id] as string] : [];
}

/** The contract the server model will meet; the device rules meet it today. */
export interface InsightModel {
  read: typeof read;
  plan: typeof plan;
}
export const rulesModel: InsightModel = { read, plan };

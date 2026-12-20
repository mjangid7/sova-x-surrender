/**
 * Sample content and sample data for the super app preview. All of it is placeholder:
 * names, people, quotes lists and counsellors are examples to show the flow, and the
 * interface text moves into the translation files when each feature is built for real.
 */
import type { Situation, Stage, Story as EngineStory } from "@surrender/shared/engine";
import type { CadenceLog } from "./rules";
import type { ChatMessage } from "./partner-chat";
import type { Gender } from "@/learn/growth";
import type { NeedId } from "@/learn/insight";
import type { Kind as UntangleKind } from "@/learn/untangle";

export const PARTNER = "Meera";

const IST = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" });
export const today = () => IST.format(new Date());
export function dayOffset(days: number, from = today()): string {
  const d = new Date(`${from}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
}

// ---------- Today ----------

export interface Ritual {
  id: string;
  label: string;
  time: "am" | "pm";
}

export const defaultRituals: Ritual[] = [
  { id: "quiet", label: "Two quiet minutes before the phone", time: "am" },
  { id: "note", label: `Send ${PARTNER} a good-morning note`, time: "am" },
  { id: "water", label: "Water and a short stretch", time: "am" },
  { id: "walk", label: "Evening walk, no phone", time: "pm" },
  { id: "dinner", label: "Phones away at dinner", time: "pm" },
  { id: "review", label: "Nightly review", time: "pm" },
];

/** About four months of practice with a few gaps, so the heatmap has something to show. */
function sampleDays(): string[] {
  const out: string[] = [];
  for (let i = 1; i <= 130; i++) if ((i * 7) % 11 !== 3 && i % 23 !== 0) out.push(dayOffset(-i));
  return out;
}

export interface Wisdom {
  id: string;
  text: string;
  source: string;
  tradition: "Stoic" | "Gita" | "Elders";
  meaning: string;
  question: string;
}

/** A sample of the verified list. Each line is checked against its source before launch. */
export const wisdom: Wisdom[] = [
  {
    id: "w1",
    text: "Some things are in our control and others not.",
    source: "Epictetus, Enchiridion 1",
    tradition: "Stoic",
    meaning:
      "Your tone, your effort and your apology are yours. Whether your partner forgives today is theirs. Put your energy where your hands reach.",
    question: "What is one thing in tonight's disagreement that is fully in your hands?",
  },
  {
    id: "w2",
    text: "We suffer more often in imagination than in reality.",
    source: "Seneca, Letters to Lucilius 13",
    tradition: "Stoic",
    meaning:
      "Most of the fight in your head never happens. Ask the question before you answer it for them.",
    question: "What are you assuming about your partner that you have not checked?",
  },
  {
    id: "w3",
    text: "You have a right to your actions, but never to the fruits of your actions.",
    source: "Bhagavad Gita 2.47",
    tradition: "Gita",
    meaning:
      "Do your part in the home well because it is your part, not to be thanked or to win the next argument.",
    question: "Which duty will you do well today without keeping score?",
  },
  {
    id: "w4",
    text: "The universe is change; our life is what our thoughts make it.",
    source: "Marcus Aurelius, Meditations 4.3",
    tradition: "Stoic",
    meaning:
      "The story you tell yourself about your partner shapes how you treat them. Choose the kinder true story.",
    question: "What is a kinder, still true, way to tell today's story?",
  },
];

export const dutyRoles = ["Partner", "Son or daughter", "Friend", "At work", "To myself"] as const;

// ---------- Coach tools ----------

export const lenses = [
  {
    id: "stoic",
    name: "Stoic lens",
    detail: "Separate what you control from what you don't",
    wisdomId: "w1",
    reply:
      "Looking through a Stoic lens: your partner's mood after work is not yours to control. How you greet them, and whether you ask before assuming, is. Tonight, try one question before any complaint: “How was it today, really?”",
  },
  {
    id: "gita",
    name: "Gita lens",
    detail: "Do your duty well, let go of the outcome",
    wisdomId: "w3",
    reply:
      "Looking through the Gita's lens: do your share of the evening well, because it is yours to do, not to be noticed. Then name, once and calmly, what you need. Letting go of the outcome is not giving up the request.",
  },
  {
    id: "elders",
    name: "Elder's advice",
    detail: "What a wise elder in the family might say",
    wisdomId: "w2",
    reply:
      "An elder might say: don't settle a matter of the heart at the end of a tired day. Eat together first. Tomorrow morning, say the one sentence that matters, and then listen twice as long as you speak.",
  },
] as const;

export const secondOpinionSample = {
  question:
    "My parents want us to move in with them after the wedding. I'm unsure. What should I think about?",
  views: [
    {
      who: "Your own view",
      text: "You want to support your parents and also want room to build your own habits as a couple. Both are real. The question is less “yes or no” and more “on what terms, and for how long”.",
    },
    {
      who: `${PARTNER}'s likely view`,
      text: "She may worry about losing say over the home, and about being judged on cooking, timings and guests. She may also value the support. Ask her what would make it feel like her home too.",
    },
    {
      who: "A family elder's view",
      text: "Living together works when roles are clear from the first week: who runs the kitchen, who handles money, how disagreements are raised. It fails when everyone assumes.",
    },
  ],
  common:
    "All three views agree on one thing: decide the terms together before the move, not after.",
  step: `Open a topic with ${PARTNER}: “Living with my parents: our terms”. Write down three things each of you needs.`,
};

export const clarityPresets = [
  "My partner was cold to me all evening",
  "My mother-in-law criticised my cooking",
  "My partner forgot our plan again",
  "I'm anxious about telling my parents about us",
];

export const claritySample = {
  echo: "Your partner was distant all evening and you felt shut out.",
  wisdomId: "w1",
  control: [
    "How you open the conversation",
    "Asking instead of assuming",
    "Saying what you need in one sentence",
    "Taking a short walk before you talk",
  ],
  notControl: [
    "What kind of day they had",
    "Whether they want to talk tonight",
    "How quickly they warm up again",
  ],
  plan: [
    "Tonight: “You seemed far away. Is something on your mind? I'm here if you want to talk.”",
    "If not now, ask when. Then let it rest.",
    "Tomorrow: share how the evening felt for you, in one sentence starting with “I”.",
  ],
};

export const emotions = [
  {
    id: "fear",
    name: "Fear",
    forWhat: "Fear is trying to protect something you value. Ask: what am I afraid of losing?",
  },
  {
    id: "anger",
    name: "Anger",
    forWhat: "Anger marks a line that feels crossed. Ask: which need or boundary is this guarding?",
  },
  {
    id: "sadness",
    name: "Sadness",
    forWhat: "Sadness helps you let go and asks for comfort. Ask: what am I missing?",
  },
  {
    id: "shame",
    name: "Shame",
    forWhat:
      "Shame says “I am bad” when the truth is usually “I did something I regret”. Ask: what can I repair?",
  },
  {
    id: "lonely",
    name: "Loneliness",
    forWhat: "Loneliness is a call to connect. Ask: who could I reach out to today?",
  },
  {
    id: "jealous",
    name: "Jealousy",
    forWhat:
      "Jealousy points at something you want or fear losing. Ask: what reassurance do I need, and can I ask for it plainly?",
  },
] as const;

export const desiredFeelings = ["Calm", "Confident", "Close", "Respected", "Light", "Patient"];

export const replySample = {
  from: "Meera, on WhatsApp",
  text: "You said you'd be home by 8. It's 10. Don't bother coming for dinner.",
  temperature: "simmering" as const,
  feeling:
    "She may feel let down and alone with the evening she planned. Under the anger is probably “I matter less than work”.",
  replies: [
    {
      kind: "Own it",
      text: "You're right, I said 8 and didn't let you know. I'm sorry. I'm leaving now. Can I still come and sit with you?",
    },
    {
      kind: "Warm",
      text: "I hate that I made you wait. You planned tonight for us and I let it slip. I'm on my way.",
    },
    {
      kind: "Boundary, kindly",
      text: "I'm sorry I didn't message. I'm still stuck for 30 minutes. I'll call you on the way so we can talk properly.",
    },
  ],
};

export const ventSample = {
  transcript:
    "I'm so tired of being the one who remembers everything. The bills, her mother's birthday, the gas booking. Nobody notices until something is missed, and then it's my fault.",
  points: [
    "I carry most of the household planning, and it is invisible until something slips.",
    "I want the work noticed, and some of it handed over completely.",
    "Proposal: one of us owns bills and bookings end to end, the other owns family dates.",
  ],
};

export const counsellors = [
  {
    name: "Sample listing: Dr. A. Rao",
    detail: "Couples counsellor · English, Hindi · online",
    note: "Vetted listings arrive with partner clinics",
  },
  {
    name: "Sample listing: S. Menon, M.Phil",
    detail: "Family and in-law issues · English, Malayalam · Kochi and online",
    note: "Vetted listings arrive with partner clinics",
  },
  {
    name: "Sample listing: R. Kapoor",
    detail: "Separation and divorce support · English, Hindi · Delhi",
    note: "Vetted listings arrive with partner clinics",
  },
];

export const importSample = [
  { who: "Meera", text: "Can you at least call when you're going to be late?" },
  { who: "You", text: "You're making a big deal out of nothing." },
  { who: "Meera", text: "Forget it. You never care anyway." },
  { who: "You", text: "Whatever." },
];

// ---------- Grow ----------

export const struggles = [
  {
    id: "anger",
    name: "Anger or frustration",
    days: [
      "Notice the first sign: where anger starts in your body",
      "The pause: ninety seconds before you reply",
      "Under the anger: the need it guards",
      "Say it as a need, not a charge",
      "Repair: the apology that names what you did",
      "When they are angry: listening without defending",
      "Your plan for the next hot moment",
    ],
  },
  {
    id: "relationship",
    name: "Relationship struggles",
    days: [
      "What is actually going wrong, in one sentence",
      "Your part, and only your part",
      "What your partner might be carrying",
      "One small kindness a day",
      "Asking for what you need",
      "Opening one topic together",
      "What you will keep doing",
    ],
  },
  {
    id: "anxiety",
    name: "Anxiety and overthinking",
    days: [
      "Name the worry and write it down",
      "What is in your control",
      "Checking the story against the facts",
      "Breath before thought",
      "One brave conversation",
      "A worry window, not a worry day",
      "Your calm-down plan",
    ],
  },
  {
    id: "discipline",
    name: "Lack of discipline",
    days: [
      "One promise you keep to yourself",
      "Making it small enough to start",
      "Morning and evening anchors",
      "When you miss a day",
      "Keeping your word to others",
      "Duty before mood",
      "Your 21-day goal",
    ],
  },
  {
    id: "grief",
    name: "Loss or grief",
    days: [
      "Letting the loss be real",
      "What you miss, in your own words",
      "Who can carry this with you",
      "Small routines that hold you",
      "Anger and guilt in grief",
      "What you want to keep",
      "A gentle next step",
    ],
  },
  {
    id: "purpose",
    name: "Finding purpose",
    days: [
      "What you want to have built in ten years",
      "Your values, in three words",
      "Duties you are proud of",
      "Where you lead and where you follow",
      "One decision you have been avoiding",
      "Your North Star sentence",
      "This week's one action",
    ],
  },
  {
    id: "family",
    name: "Family pressure",
    days: [
      "What your family expects, and what you expect",
      "Respect without giving up your say",
      "Talking to parents about your partner",
      "In-laws: boundaries and belonging",
      "When you are caught in the middle",
      "One honest conversation",
      "The family life you want to build",
    ],
  },
] as const;
export type StruggleId = (typeof struggles)[number]["id"];

export const values = [
  "Family",
  "Honesty",
  "Faith",
  "Freedom",
  "Security",
  "Growth",
  "Service",
  "Adventure",
  "Loyalty",
  "Health",
  "Learning",
  "Respect",
];

export interface Person {
  id: string;
  name: string;
  age: number;
  perYear: number;
  city: string;
}
export interface Visit {
  personId: string;
  day: string;
  note: string;
}

/** A rough, plainly labelled estimate: average life expectancy is about 80 for this view. */
export const EXPECTANCY = 80;
/** "~108 visits left with Mummy", or plainer words when the estimate is very small. */
export function visitsLabel(p: Person): string {
  const n = visitsLeft(p);
  return n <= 2 ? `Every visit with ${p.name} counts` : `~${n} visits left with ${p.name}`;
}
export const visitsLeft = (p: Person) => Math.max(1, Math.round((EXPECTANCY - p.age) * p.perYear));

export const visitNotes = [
  "Sunday lunch",
  "Chai on the balcony",
  "Temple together",
  "Just because",
];

export const cyclePhases = [
  {
    name: "Menstrual",
    from: 1,
    to: 5,
    plain: "Energy is low. Rest counts as progress.",
    cue: "A low-key evening at home, and taking dinner off her plate, will feel caring.",
    color: "#C2416B",
  },
  {
    name: "Follicular",
    from: 6,
    to: 13,
    plain: "Energy is rebuilding. A good time for plans and new things.",
    cue: "A low-pressure check-in later will feel supportive. A plan for the weekend may be welcome.",
    color: "#7CC6A6",
  },
  {
    name: "Ovulation",
    from: 14,
    to: 16,
    plain: "Energy and confidence often peak.",
    cue: "A good window for time together and conversations you've been saving.",
    color: "#F2B43C",
  },
  {
    name: "Luteal",
    from: 17,
    to: 28,
    plain: "Energy winds down. Feelings can run closer to the surface.",
    cue: "Patience and small comforts help. Save hard topics for later if you can.",
    color: "#E9C85A",
  },
] as const;
export function cyclePhase(day: number) {
  return cyclePhases.find((p) => day >= p.from && day <= p.to) ?? cyclePhases[3];
}
export const symptoms = [
  "Cramps",
  "Tired",
  "Headache",
  "Low mood",
  "Irritable",
  "Bloated",
  "Energetic",
];

export const milestones = [
  { days: 7, name: "First week" },
  { days: 21, name: "Three weeks" },
  { days: 63, name: "Nine weeks" },
  { days: 100, name: "Hundred days" },
  { days: 365, name: "A full year" },
];

// ---------- Us ----------

/** Daily questions: specific, about real moments, easy to answer out loud in a minute. */
export const questions = [
  "What's one small thing I did this week that you never thanked me for, or I never thanked you for?",
  "Which habit from your parents' marriage do you want us to keep, and which one to drop?",
  "When did you last feel really proud of me? What was I doing?",
  "What's one thing on your mind that I could take off it this week?",
  "What's a dream you've never said out loud because it sounded silly?",
  "Finish this: I feel most loved by you when you…",
  "What's one argument we keep having that you'd like us to solve differently?",
  "If we had a free Sunday with no family and no chores, what would you want us to do?",
  "What's something about your childhood you wish I understood better?",
  "Which moment from our wedding or our first year do you replay the most?",
  "What's one thing I say when I'm stressed that hurts more than I realise?",
  "What would make our mornings five minutes nicer?",
  "Who in our families do you think has a good marriage, and why?",
  "What's one thing you'd like me to ask you about more often?",
];
export const partnerAnswers = [
  "When you made tea without asking on Tuesday. I was running late and it saved my morning.",
  "Keep: everyone at the table, no TV. Drop: never talking about money until it's a fight.",
  "At Riya's wedding, when you calmed my uncle down without making him feel small.",
  "Booking the gas cylinder and the car service. I keep forgetting and then feel bad.",
  "Learning to paint properly. Even one weekend class.",
  "…put your phone face down when I start talking. It's such a small thing.",
  "Your mother's calls during dinner. I don't want you to stop, just not at 9.",
  "Long breakfast, the old bookshop, then a nap. No plans after 4.",
  "That my dad's silence wasn't calm. I learnt to read moods before I learnt to read.",
  "Dancing badly at the sangeet, and you not caring who was watching.",
  "“Not now.” I know you mean later, but it sounds like never.",
  "Five minutes of chai on the balcony before the phones come out.",
  "Your Nani and Nana. They still argue about cricket and hold hands after.",
  "My painting. And how I'm actually doing, not just my day.",
];

export const pastAnswers = [
  {
    day: dayOffset(-1),
    question: "What made you laugh this week?",
    mine: "Your impression of my boss on the phone.",
    theirs: "Watching you try to fix the tap with a butter knife.",
  },
  {
    day: dayOffset(-2),
    question: "What is one thing you'd like us to do more often?",
    mine: "Long walks after dinner.",
    theirs: "Cooking together on Sundays.",
  },
  {
    day: dayOffset(-3),
    question: "What did you need yesterday that you didn't ask for?",
    mine: "Ten minutes of quiet when I got home.",
    theirs: "A hug before you started on the news.",
  },
];

export const moods = [
  { emoji: "☀", label: "Good day" },
  { emoji: "☁", label: "Bit heavy" },
  { emoji: "⚡", label: "Stressed, be gentle" },
  { emoji: "🫖", label: "Need quiet" },
  { emoji: "♡", label: "Missing you" },
  { emoji: "😤", label: "Officially annoyed (with love)" },
];

export const hardDayHelps = [
  "Quiet space for an hour",
  "Take dinner off my plate",
  "A long hug, no advice",
  "Just listen while I vent",
  "Handle the family call tonight",
  "Early night, lights off",
];

export const explainToday = [
  "My energy is low today. It's not about you. A quiet evening would help.",
  "I'm more sensitive than usual. If I'm short with you, tell me gently.",
  "I'd love a little extra care tonight. Small things count.",
];
export const repairCards = [
  "I was short with you earlier. That wasn't fair. I'm sorry.",
  "Can we start this evening over? I'd like to.",
  "Thank you for being patient with me today.",
];

export interface Idea {
  id: string;
  title: string;
  detail: string;
  adult?: boolean;
}
export const ideas: Idea[] = [
  {
    id: "i1",
    title: "Cook a dish from her childhood",
    detail: "Call her mother for the recipe together",
  },
  { id: "i2", title: "Sunrise walk and chai", detail: "No phones until you're back" },
  { id: "i3", title: "Old photos night", detail: "Each picks five photos and tells the story" },
  {
    id: "i4",
    title: "Plan a weekend trip under ₹5,000",
    detail: "One evening, one map, no booking pressure",
  },
  { id: "i5", title: "Dance in the living room", detail: "Three songs each, no judgement" },
  { id: "i6", title: "Volunteer together for a morning", detail: "A cause you both care about" },
  { id: "i7", title: "Learn something new together", detail: "Pottery, a language, a recipe" },
  {
    id: "i8",
    title: "Stargazing on the terrace",
    detail: "Blanket, snacks and questions from the deck",
  },
  {
    id: "a1",
    title: "Guided massage evening",
    detail: "Take turns, one asks, one listens",
    adult: true,
  },
  {
    id: "a2",
    title: "Talk about what you'd like more of",
    detail: "Directly, playfully or gradually: your pick",
    adult: true,
  },
  {
    id: "a3",
    title: "A slow evening with no plan",
    detail: "Candles, music, no screens",
    adult: true,
  },
];
/** The demo partner's private answers. Only shared yeses are ever shown. */
export const partnerIdeaYes = new Set(["i1", "i3", "i4", "i5", "i8", "a1", "a3"]);

export const knowMe = [
  {
    q: `${PARTNER}'s comfort food after a bad day`,
    options: ["Rajma chawal", "Maggi", "Dosa"],
    answer: 0,
  },
  {
    q: `Where ${PARTNER} would go for a free weekend`,
    options: ["Mountains", "Beach", "Stay home"],
    answer: 0,
  },
  { q: `What drains ${PARTNER} most`, options: ["Crowds", "Unclear plans", "Loud TV"], answer: 1 },
  {
    q: `${PARTNER}'s favourite time of day`,
    options: ["Early morning", "Evening", "Late night"],
    answer: 0,
  },
];
export const likelyCards = [
  "Who's more likely to forget where they kept the keys?",
  "Who's more likely to cry at an ad?",
  "Who's more likely to plan a surprise?",
  "Who's more likely to say sorry first?",
];

export interface VaultItem {
  id: string;
  category: string;
  text: string;
  by: "me" | "partner";
}
export const vaultSample: VaultItem[] = [
  {
    id: "v1",
    category: "Food",
    text: "Meera: masala chai with less sugar, filter coffee on Sundays",
    by: "me",
  },
  { id: "v2", category: "Food", text: "Comfort meal: rajma chawal with papad", by: "me" },
  { id: "v3", category: "Sizes", text: "Ring size 12, kurta size M", by: "me" },
  { id: "v4", category: "Flowers", text: "Tuberose and white lilies, never roses", by: "me" },
  {
    id: "v5",
    category: "Things she said",
    text: "Wants to see the Rann of Kutch in winter",
    by: "me",
  },
  {
    id: "v6",
    category: "About you",
    text: "Hates being woken before 7. Loves the old Kishore Kumar songs",
    by: "partner",
  },
];

export interface DateItem {
  id: string;
  title: string;
  day: string;
}
export const datesSample: DateItem[] = [
  { id: "d1", title: "First met", day: "2024-02-14" },
  { id: "d2", title: "Engagement", day: "2025-11-30" },
  { id: "d3", title: "Meera's birthday", day: "2027-01-09" },
  { id: "d4", title: "Trip to Rishikesh", day: dayOffset(26) },
];

export const journeys = [
  {
    id: "talk",
    name: "Talk",
    detail: "Feeling heard, timing, tone",
    steps: [
      "How each of us likes to be listened to",
      "Our worst-timed conversations",
      "A signal for “not now, later”",
    ],
    template: "Our way of talking when it matters",
  },
  {
    id: "money",
    name: "Money",
    detail: "Joint or separate, saving, family support",
    steps: [
      "What money meant in each of our homes",
      "Joint, separate or both",
      "How much we send home, and how we decide",
    ],
    template: "How we handle money",
  },
  {
    id: "household",
    name: "Household",
    detail: "Who owns what, end to end",
    steps: [
      "List every invisible task",
      "Choose owners, not helpers",
      "A monthly check on the load",
    ],
    template: "Who owns which part of the home",
  },
  {
    id: "inlaws",
    name: "In-laws",
    detail: "Boundaries and belonging",
    steps: [
      "What each family expects of us",
      "Visits, calls and money",
      "What we say together when we disagree with them",
    ],
    template: "Our families and us",
  },
  {
    id: "intimacy",
    name: "Intimacy",
    detail: "Closeness, at your own pace",
    steps: ["What closeness means to each of us", "How we like to bring it up", "One thing to try"],
    template: "Feeling close",
  },
  {
    id: "career",
    name: "Career and city",
    detail: "Whose job decides, and when",
    steps: [
      "Where we each want to be in five years",
      "If one of us gets an offer elsewhere",
      "Career breaks",
    ],
    template: "Our careers and where we live",
  },
];

export const hardTalkTemplates = [
  {
    name: "Raising something that's hurt you",
    opener: "There's something I've been carrying that I'd like us to look at together.",
  },
  {
    name: "Asking for a change",
    opener: "I'd like to ask for one change, and hear what you'd need from me in return.",
  },
  { name: "Owning a mistake", opener: "I got something wrong and I want to own it properly." },
];

export const agreementTemplates = [
  {
    name: "Domain ownership",
    detail: "One person owns a whole area: planning, doing and remembering",
    title: "I own groceries, end to end",
    body: "I plan the list, order or shop, and keep the kitchen stocked. Meera doesn't check or remind. If something is missing, it's mine to fix, and she says so once, kindly.",
  },
  {
    name: "Heads-up pact",
    detail: "A tiny promise that prevents a recurring fight",
    title: "A heads-up when plans change",
    body: "If either of us will be more than 30 minutes late, we send a message before the time, not after.",
  },
  {
    name: "Family visits",
    detail: "Agree once instead of arguing every week",
    title: "Sundays with family",
    body: "Two Sundays a month with my parents, one with Meera's, one for just us.",
  },
];

export const coupleMemory = [
  { kind: "Agreement", text: "Heads-up text when late (since 3 Oct). Kept 9 of 10 times." },
  { kind: "Sensitivity", text: "Comments about cooking in front of family land hard for Meera." },
  { kind: "Sensitivity", text: "You need 20 minutes to unwind after work before serious talk." },
  { kind: "Resolved", text: "Weekend plans: alternate who plans (resolved 12 Sep)." },
  { kind: "Preference", text: "Both prefer talking things through on a walk rather than at home." },
];

export const patterns = [
  {
    trigger: "Late evenings at work",
    count: 4,
    note: "Three of four came on Thursdays. Your heads-up pact has helped: one in the last month.",
  },
  {
    trigger: "Family visit planning",
    count: 3,
    note: "Usually starts with a phone call from a parent. A fixed plan might prevent it.",
  },
  {
    trigger: "Household load",
    count: 2,
    note: "Both times about invisible tasks. Consider a domain-ownership agreement.",
  },
];

export const issueMapSample = {
  both: [
    "You both want evenings to feel like time together",
    "Neither wants the same fight every week",
  ],
  differ: ["How late is too late without a message", "Whether work calls at dinner are acceptable"],
  needs: [
    { who: "You", need: "Respect for your work pressures" },
    { who: PARTNER, need: "To feel she matters more than the phone" },
  ],
  options: [
    {
      name: "Heads-up pact",
      you: "One message before the time",
      partner: "No more waiting without knowing",
    },
    {
      name: "Two phone-free dinners a week",
      you: "Give up two evenings of calls",
      partner: "Plan around the busy days",
    },
  ],
};

export const landscape = [
  {
    id: "honest",
    name: "Honest with each other",
    detail: "We can say hard things and be believed",
  },
  {
    id: "pace",
    name: "Same pace in life",
    detail: "We're ready for the same things at the same time",
  },
  {
    id: "grow",
    name: "Help each other grow",
    detail: "Each of us is becoming better because of the other",
  },
  { id: "load", name: "Share the load", detail: "No one carries the whole home in their head" },
  { id: "adjust", name: "Learn and adjust", detail: "When something isn't working, we change it" },
];
export const partnerLandscape: Record<string, number> = {
  honest: 4,
  pace: 3,
  grow: 4,
  load: 2,
  adjust: 3,
};

export const primerCards = [
  "Differences are a starting point for a conversation, not a verdict.",
  "These are feelings, not facts. Each is true for the person who wrote it.",
  "Pick one area this week. Not five.",
  "If a gap stings, say so, and come back to it tomorrow.",
];

export interface Circle {
  id: string;
  name: string;
  kind: "couple" | "family" | "parent" | "friends";
  members: string[];
  question: string;
  answers: Record<string, string | null>;
}
export const circlesSample: Circle[] = [
  {
    id: "c-family",
    name: "Sharma family",
    kind: "family",
    members: ["Mummy", "Papa", "Riya"],
    question: "What's one thing from our childhood home you want to keep doing?",
    answers: {
      Mummy: "Sunday mornings with jalebi and the whole family at the table.",
      Papa: "Diwali cleaning together, even if everyone complains.",
      Riya: null,
    },
  },
  {
    id: "c-parent",
    name: "Me and Papa",
    kind: "parent",
    members: ["Papa"],
    question: "What's a lesson you learned the hard way?",
    answers: { Papa: "Never sign anything on the day you're asked to." },
  },
];
export const circleKinds = [
  { id: "family", name: "Family", detail: "Parents, siblings, in-laws" },
  { id: "parent", name: "Parent and child", detail: "Just the two of you" },
  { id: "friends", name: "Friends", detail: "Your closest few" },
] as const;

export const voiceScript = [
  {
    who: "Mediator",
    text: "Welcome, both of you. You opened this, so you go first. In a sentence or two, what's on your mind?",
  },
  {
    who: "You",
    text: "I feel like weekends disappear into family visits and we never get time just for us.",
  },
  { who: "Mediator", text: "Thank you. Meera, before you reply: what did you hear?" },
  {
    who: PARTNER,
    text: "That you miss time with just me. I miss it too, but I also don't want my parents to feel left out.",
  },
  {
    who: "Mediator",
    text: "So you both want time together, and you both care about your families. When did this feeling first show up for each of you?",
  },
  { who: "You", text: "Probably after the wedding. Every Sunday got booked." },
  { who: PARTNER, text: "For me when my mother said we never visit. I felt guilty." },
  {
    who: "Mediator",
    text: "That's honest. Let's look at one option: one Sunday a month that belongs only to the two of you. How does that sit?",
  },
];

export const roomScript = [
  {
    who: "You",
    text: "I wanted to talk about how I've been handling the money conversations.",
    secs: 9,
  },
  { who: PARTNER, text: "Okay. I've noticed you go quiet when I bring up the budget.", secs: 7 },
  { who: "You", text: "I do. I feel like I'm being judged for the car loan.", secs: 8 },
  {
    who: "Mediator",
    text: "Thank you for naming that. Meera, is judgment what you intend?",
    secs: 6,
  },
  { who: PARTNER, text: "No. I'm scared, not judging. I grew up with debt at home.", secs: 10 },
  {
    who: "You",
    text: "I didn't know that's where it came from. I can take ownership of the loan plan.",
    secs: 11,
  },
  {
    who: "Mediator",
    text: "That sounds like a step. Shall I note “I own the loan plan, with a monthly update on the 1st” as a draft agreement?",
    secs: 6,
  },
];

export const roomHistory = [
  {
    title: "Money talk and the car loan",
    day: dayOffset(-5),
    mins: 18,
    summary: "Both named fears about debt. You will own the loan plan, with a monthly update.",
  },
  {
    title: "Diwali plans with both families",
    day: dayOffset(-21),
    mins: 24,
    summary: "Split the days. Meera calls her mother, you call yours. Revisit after Diwali.",
  },
];

// ---------- State ----------

export interface EmotionEntry {
  id: string;
  day: string;
  emotion: string;
  feeling: string;
  want: string;
}
export interface Review {
  day: string;
  roles: Record<string, number>;
  note: string;
}

export interface PreviewState {
  version: number;
  ritualsDone: Record<string, string[]>;
  practiceDays: string[];
  restDaysUsed: number;
  wisdomSaved: string[];
  reviews: Review[];
  myMood: { emoji: string; label: string; at: string } | null;
  questionDay: string;
  questionAnswer: string | null;
  partnerAnswered: boolean;
  goal: { target: string; start: string; answers: Record<string, boolean> } | null;
  emotions: EmotionEntry[];
  path: { struggle: StruggleId; start: string; done: number[] } | null;
  direction: { values: string[]; northStar: string; identity: string; action: string };
  people: Person[];
  visits: Visit[];
  cycle: {
    on: boolean;
    start: string;
    length: number;
    symptoms: Record<string, string[]>;
    share: { phase: boolean; cues: boolean; symptoms: boolean };
  };
  hardDaySent: { helps: string[]; at: string } | null;
  deck: Record<string, "yes" | "maybe" | "no">;
  adultDeck: boolean;
  vault: VaultItem[];
  dates: DateItem[];
  circles: Circle[];
  landscapeMine: Record<string, number>;
  ratings: Record<string, number>;
  attachments: Record<string, string[]>;
  memoryHidden: string[];
  /** Coach › Learn: stories finished and practised. */
  storiesRead: string[];
  practiced: string[];
  /** The love profile questionnaire. */
  profile: { answers: Record<string, string | number>; shared: boolean } | null;
  /**
   * Where the member is in life, from the stage check-in. `age` overrides the age from the
   * date of birth (useful for trying the app at another age). Asked again every 30 days.
   */
  lifeStage: {
    stage: Stage;
    age: number | null;
    askedAt: string;
    /** The exact situation picked; older saves only have the stage. */
    situation?: Situation;
    /** Has children: adds parenting and co-parenting items. */
    kids?: boolean;
  } | null;
  /** Engine questions answered privately, by question id. */
  reflections: Record<string, { text: string; at: string }>;
  /** Engine guides saved for later. */
  guidesSaved: string[];
  /** Guide steps the member said they would try, by guide id. */
  guideSteps: Record<string, number[]>;
  /** Today's three: check-in, question and story done on `day`. */
  daily: { day: string; done: ("checkin" | "question" | "story")[] } | null;
  /** The 2-2-2-2 rhythm log; null until the member logs something (sample history shows). */
  rhythm: CadenceLog[] | null;
  /** Relationship rules the member said they would try. */
  rulesTried: string[];
  /** Partner chat: null until first opened, then the sample thread plus what was sent. */
  chat: ChatMessage[] | null;
  /** When the member last looked at the chat, for the unread count on Us. */
  chatSeenAt: string | null;
  /**
   * Man or woman, from onboarding, the stage check-in or settings; null when not given.
   * It adds lessons, tips and a gentle lean in the feed on top of the shared content.
   */
  gender: Gender | null;
  /** Growth lessons the member said they'd try. */
  growthTried: string[];
  /** Private answers to growth lesson questions, by lesson id. */
  growthNotes: Record<string, { text: string; at: string }>;
  /** Monthly check-ups by situation: when, and the score for each question. */
  checkups: Partial<Record<Situation, { at: string; answers: Record<string, number> }>>;
  /** AI help: paused by the member, and signals before this day forgotten. */
  aiPaused: boolean;
  aiForgotAt: string | null;
  /** One-tap quick checks the coach asked, with the answer (2 fine … 0 needs care). */
  quickChecks: { day: string; need: NeedId; score: number }[];
  /** Answers to follow-up questions the coach wrote, by question id. */
  followUpAnswers: Record<string, { text: string; at: string }>;
  /** Nudge notifications turned off. */
  nudgesOff: boolean;
  /** The last "Untangle it" check: what kind of complicated, and the answers. */
  untangle: { at: string; kind: UntangleKind; answers: Record<string, number> } | null;
  /** Stories the coach agent wrote for this member, kept so they can be read again. */
  aiStories: EngineStory[];
}

export function initialPreview(): PreviewState {
  return {
    version: 1,
    ritualsDone: {},
    practiceDays: sampleDays(),
    restDaysUsed: 1,
    wisdomSaved: [],
    reviews: [],
    myMood: null,
    questionDay: today(),
    questionAnswer: null,
    partnerAnswered: false,
    goal: {
      target: "Did I put my phone away for the first hour at home?",
      start: dayOffset(-8),
      answers: Object.fromEntries(
        [-8, -7, -6, -5, -4, -3, -2, -1].map((d) => [dayOffset(d), d !== -5]),
      ),
    },
    emotions: [
      {
        id: "e1",
        day: dayOffset(-2),
        emotion: "Anger",
        feeling: "Unheard when my plans were cancelled again",
        want: "Calm",
      },
      {
        id: "e2",
        day: dayOffset(-6),
        emotion: "Fear",
        feeling: "Worried about telling Papa about the job change",
        want: "Confident",
      },
    ],
    path: { struggle: "anger", start: dayOffset(-2), done: [0, 1] },
    direction: {
      values: ["Family", "Honesty", "Growth"],
      northStar: "A calm, honest home where both of us keep growing and our parents feel welcome.",
      identity: "Someone who keeps his word",
      action: "Call Papa about the job change this weekend",
    },
    people: [
      { id: "p1", name: "Mummy", age: 62, perYear: 6, city: "Indore" },
      { id: "p2", name: "Papa", age: 66, perYear: 6, city: "Indore" },
      { id: "p3", name: "Nani", age: 84, perYear: 2, city: "Ujjain" },
    ],
    visits: [
      { personId: "p1", day: dayOffset(-18), note: "Sunday lunch" },
      { personId: "p2", day: dayOffset(-18), note: "Sunday lunch" },
      { personId: "p3", day: dayOffset(-140), note: "Temple together" },
    ],
    cycle: {
      on: false,
      start: dayOffset(-11),
      length: 28,
      symptoms: {},
      share: { phase: true, cues: true, symptoms: false },
    },
    hardDaySent: null,
    deck: {},
    adultDeck: false,
    vault: vaultSample,
    dates: datesSample,
    circles: circlesSample,
    landscapeMine: {},
    ratings: {},
    attachments: { sample: ["Monthly budget.pdf"] },
    memoryHidden: [],
    storiesRead: ["same-fight", "fine"],
    practiced: [],
    profile: null,
    lifeStage: null,
    reflections: {},
    guidesSaved: [],
    guideSteps: {},
    daily: null,
    rhythm: null,
    rulesTried: [],
    chat: null,
    chatSeenAt: null,
    gender: null,
    growthTried: [],
    growthNotes: {},
    checkups: {},
    aiPaused: false,
    aiForgotAt: null,
    quickChecks: [],
    followUpAnswers: {},
    nudgesOff: false,
    untangle: null,
    aiStories: [],
  };
}

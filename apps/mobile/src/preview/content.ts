/**
 * Sample content and sample data for the super app preview. All of it is placeholder:
 * names, people, quotes lists and counsellors are examples to show the flow, and the
 * interface text moves into the translation files when each feature is built for real.
 */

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

export const loveQuestions = [
  {
    group: "attachment",
    text: "When your partner goes quiet for a day, you usually…",
    options: [
      { label: "Assume they're busy and carry on", value: "secure" },
      { label: "Worry something is wrong between you", value: "anxious" },
      { label: "Feel relieved to have some space", value: "avoidant" },
    ],
  },
  {
    group: "attachment",
    text: "After a fight, you want to…",
    options: [
      { label: "Talk it through once you've both cooled down", value: "secure" },
      { label: "Fix it right away, before sleeping", value: "anxious" },
      { label: "Be left alone until it passes", value: "avoidant" },
    ],
  },
  {
    group: "attachment",
    text: "Depending on a partner feels…",
    options: [
      { label: "Natural, in both directions", value: "secure" },
      { label: "Necessary, but I fear they'll pull away", value: "anxious" },
      { label: "Uncomfortable. I prefer to manage myself", value: "avoidant" },
    ],
  },
  {
    group: "language",
    text: "You feel most loved when your partner…",
    options: [
      { label: "Takes a task off your plate without being asked", value: "acts" },
      { label: "Tells you what they admire in you", value: "words" },
      { label: "Gives you their full, unhurried attention", value: "time" },
      { label: "Holds your hand or hugs you", value: "touch" },
      { label: "Brings you a small thoughtful thing", value: "gifts" },
    ],
  },
  {
    group: "language",
    text: "What hurts most is when your partner…",
    options: [
      { label: "Leaves the work to you", value: "acts" },
      { label: "Speaks harshly or forgets to say thank you", value: "words" },
      { label: "Is on the phone when you're together", value: "time" },
      { label: "Pulls away physically", value: "touch" },
      { label: "Forgets an occasion", value: "gifts" },
    ],
  },
  {
    group: "conflict",
    text: "In a disagreement, you tend to…",
    options: [
      { label: "Say it straight away", value: "direct" },
      { label: "Think it over and raise it later", value: "reflective" },
      { label: "Keep the peace and let it go", value: "avoiding" },
    ],
  },
  {
    group: "conflict",
    text: "When your partner raises a problem, you first…",
    options: [
      { label: "Look for a solution", value: "direct" },
      { label: "Want to understand how they feel", value: "reflective" },
      { label: "Feel blamed and want it to stop", value: "avoiding" },
    ],
  },
] as const;

export const loveLanguages: Record<string, string> = {
  acts: "Acts of service",
  words: "Words of appreciation",
  time: "Quality time",
  touch: "Physical closeness",
  gifts: "Thoughtful gifts",
};
export const attachmentNames: Record<string, string> = {
  secure: "Steady",
  anxious: "Seeks reassurance",
  avoidant: "Needs space",
};
export const conflictNames: Record<string, string> = {
  direct: "Direct",
  reflective: "Reflective",
  avoiding: "Peace-keeping",
};

function top(values: string[]): string {
  const counts = new Map<string, number>();
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? values[0] ?? "";
}

/** The three parts of a love profile from the test answers. */
export function profileOf(answers: string[]) {
  const by = (group: string) => answers.filter((_, i) => loveQuestions[i]?.group === group);
  return {
    attachment: top(by("attachment")),
    language: top(by("language")),
    conflict: top(by("conflict")),
  };
}

export const partnerLove = { attachment: "anxious", language: "time", conflict: "reflective" };

export const manualLines: Record<string, string[]> = {
  secure: ["Tell me plainly what's going on. I can take it."],
  anxious: [
    "If you need space, tell me it's space and not distance, and when you'll be back.",
    "A short message on a busy day goes a long way.",
  ],
  avoidant: [
    "Give me an hour before we talk it through. I will come back to it.",
    "Pressure makes me shut down. A calm question opens me up.",
  ],
  acts: ["Taking one thing off my list says “I love you” louder than words."],
  words: ["Say thank you out loud. I notice."],
  time: ["Twenty minutes with your phone away matters more than a big plan."],
  touch: ["A hand on my shoulder when I'm stressed helps more than advice."],
  gifts: ["Small things that show you were thinking of me mean a lot."],
  direct: ["I raise things quickly. It isn't an attack, I just don't like it to fester."],
  reflective: ["I need a little time to find my words. Ask me again after dinner."],
  avoiding: ["I may say “it's fine” when it isn't. Ask me twice."],
};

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
    color: "#0F766E",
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
    color: "#7A4E00",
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

export const questions = [
  "What is one quiet way I support you that you'd miss if I stopped?",
  "What did your family do at dinner that you want us to keep?",
  "When did you feel closest to me this month?",
  "What is one thing I could take off your mind this week?",
  "What's a small dream you haven't told me yet?",
];
export const partnerAnswers = [
  "When you make my tea without asking on a busy morning. I'd notice the very first day.",
  "Everyone at the table, no TV, and someone always telling a story from their day.",
  "The drive back from Jaipur, when we talked for three hours and didn't touch our phones.",
  "Booking the gas cylinder and the car service. I keep forgetting and then feel bad.",
  "Learning to paint properly. Even one weekend class.",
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
  love: { answers: string[]; shared: boolean } | null;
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
    love: null,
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
  };
}

/**
 * Real Me/Learn content lists used by member tools: rituals, emotions,
 * struggle paths, values, cycle phases and milestones. Sample partner data and
 * scripted examples were deleted in kill-list PR C (issue #3).
 */

// ---------- Today ----------

export interface Ritual {
  id: string;
  label: string;
  time: "am" | "pm";
}

export const defaultRituals: Ritual[] = [
  { id: "quiet", label: "Two quiet minutes before the phone", time: "am" },
  { id: "note", label: "Send someone you love a good-morning note", time: "am" },
  { id: "water", label: "Water and a short stretch", time: "am" },
  { id: "walk", label: "Evening walk, no phone", time: "pm" },
  { id: "dinner", label: "Phones away at dinner", time: "pm" },
  { id: "review", label: "Nightly review", time: "pm" },
];

export const dutyRoles = ["Partner", "Son or daughter", "Friend", "At work", "To myself"] as const;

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

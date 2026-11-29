import type { Topic } from "@surrender/shared/engine";
import type { IconName } from "@/components/icons";

/**
 * "Untangle it": a guided check for people whose relationship is complicated. It names
 * what kind of complicated it is, asks eight questions about what's actually happening,
 * and shows a path: build it, ask once and set a date, or step back. The member decides;
 * the check only makes the picture clearer. Kept free of React so it can be tested.
 */

export const kinds = [
  "onoff",
  "undefined",
  "break",
  "family",
  "other",
  "wants",
  "distance",
] as const;
export type Kind = (typeof kinds)[number];

export const kindInfo: Record<
  Kind,
  { label: string; detail: string; icon: IconName; topic: Topic }
> = {
  onoff: {
    label: "On and off",
    detail: "We break up and get back, again and again",
    icon: "wind",
    topic: "commitment",
  },
  undefined: {
    label: "We've never defined it",
    detail: "A situationship: close, but no label",
    icon: "compass",
    topic: "commitment",
  },
  break: {
    label: "We're on a break",
    detail: "Paused, and I don't know what that means",
    icon: "clock",
    topic: "commitment",
  },
  family: {
    label: "Families won't accept it",
    detail: "Caste, religion, status or distance from home",
    icon: "family",
    topic: "family",
  },
  other: {
    label: "They're not free",
    detail: "They're with someone else, or I am",
    icon: "lock",
    topic: "trust",
  },
  wants: {
    label: "We want different things",
    detail: "Marriage, children, city or timing",
    icon: "scale",
    topic: "compatibility",
  },
  distance: {
    label: "Distance is pulling us apart",
    detail: "Different cities, no plan to close the gap",
    icon: "trip",
    topic: "distance",
  },
};

export interface UntangleQuestion {
  id: string;
  /** What it looks at, shown in the result. */
  area: string;
  text: string;
  /** Scores 2 (healthy), 1 (mixed), 0 (a warning sign). */
  options: [string, string, string];
  /** Said in the result when the answer is a warning sign. */
  warning: string;
  /** Said in the result when it's healthy. */
  strength: string;
}

export const untangleQuestions: UntangleQuestion[] = [
  {
    id: "un-consistent",
    area: "Showing up",
    text: "Do they do what they say they'll do?",
    options: ["Almost always", "Sometimes", "Rarely"],
    warning: "Their words and actions don't match often enough to plan around.",
    strength: "They keep their word, which is the base of trust.",
  },
  {
    id: "un-mutual",
    area: "Effort",
    text: "Who reaches out and makes plans?",
    options: ["Both of us, about equally", "Mostly me", "Only me"],
    warning: "You're carrying most of the effort.",
    strength: "The effort goes both ways.",
  },
  {
    id: "un-clarity",
    area: "Clarity",
    text: "Have you asked directly what this is, or where it's going?",
    options: ["Yes, and got a clear answer", "Never asked", "Yes, and got a vague answer"],
    warning: "You asked and got 'let's see'. A vague answer to a clear question is an answer.",
    strength: "You've talked about what this is.",
  },
  {
    id: "un-feeling",
    area: "How it feels",
    text: "After time together, you usually feel…",
    options: ["Calm and close", "Up and down", "Anxious or low"],
    warning: "It leaves you anxious or low more than calm.",
    strength: "Time together leaves you calm and close.",
  },
  {
    id: "un-respect",
    area: "Respect",
    text: "Do they respect your no, your time and your friends?",
    options: ["Always", "Mostly", "Not really"],
    warning:
      "Not respecting your no, your time or your friends is a red flag, whatever else is good.",
    strength: "They respect your boundaries.",
  },
  {
    id: "un-future",
    area: "The future",
    text: "Do you want the same things in the next three years?",
    options: ["Yes", "Not sure", "No"],
    warning: "You want different futures, and waiting rarely changes that.",
    strength: "You want the same kind of future.",
  },
  {
    id: "un-time",
    area: "Time stuck",
    text: "How long has it been complicated?",
    options: ["Under three months", "Three months to a year", "Over a year"],
    warning: "It's been complicated for over a year. A pattern that long is telling you something.",
    strength: "It's early enough to sort out with one honest talk.",
  },
  {
    id: "un-friends",
    area: "Friends' view",
    text: "What do your closest friends think of it?",
    options: ["They're happy for me", "They're unsure", "They're worried"],
    warning: "The people who know you best are worried.",
    strength: "Your friends are glad for you.",
  },
];

export type Path = "build" | "ask" | "step";

export const pathInfo: Record<
  Path,
  { title: string; line: string; color: "jade" | "gold" | "rose" }
> = {
  build: {
    title: "Worth a clear conversation",
    line: "There's real ground here. The complication looks solvable if you name it together and agree a next step.",
    color: "jade",
  },
  ask: {
    title: "Ask once, set a date",
    line: "The signals are mixed. Say clearly what you need, give it a short, fixed time, and let what happens be your answer.",
    color: "gold",
  },
  step: {
    title: "Time to step back",
    line: "The pattern is costing you more than it gives. Stepping back isn't failure; it's choosing yourself.",
    color: "rose",
  },
};

/** What to do next, for each path and kind. */
const kindSteps: Record<Kind, string[]> = {
  onoff: [
    "Name the loop: how many times, and what always restarts it.",
    "Decide what would have to be different this time.",
  ],
  undefined: [
    "Write the one sentence that says what you want this to be.",
    "Ask for a clear answer, not 'let's see'.",
  ],
  break: ["Agree the break's purpose, length and rules.", "Meet at the end and decide together."],
  family: [
    "Agree with your partner how firm you both are.",
    "Find one ally on each side and give families time to meet your partner.",
  ],
  other: [
    "Judge by what has changed, not what was promised.",
    "Set a private date; if nothing changes, step away.",
  ],
  wants: [
    "Each write your three-year picture and compare.",
    "Look for a real middle path, or accept there isn't one.",
  ],
  distance: [
    "Agree when you'll live in the same city, and the plan to get there.",
    "Set a regular call and visit rhythm until then.",
  ],
};

const pathSteps: Record<Path, string[]> = {
  build: [
    "Have the talk this week, in a calm moment.",
    "Agree one next step and a date to check in.",
  ],
  ask: [
    "Say what you need once, clearly.",
    "Give it three weeks. Notice what they do, not what they say.",
  ],
  step: [
    "Tell them calmly that you're stepping back.",
    "Mute, unfollow and lean on friends for the first weeks.",
    "Talk to Coach or a counsellor if it's hard to stay away.",
  ],
};

const sayBy: Record<Path, string> = {
  build:
    "I care about us, and I want us to sort out what's complicated. Can we talk about it this week?",
  ask: "I like you, and I need a real answer about where this is going. I'll give it a few weeks.",
  step: "I care about you, and this isn't working for me. I need to step back.",
};

export interface UntangleResult {
  path: Path;
  score: number;
  strengths: string[];
  warnings: string[];
  /** A red flag (no respect) or someone who isn't free decides the path. */
  redFlag: boolean;
  steps: string[];
  say: string;
  /** Decide by: three weeks from today. */
  decideBy: string;
}

export function untangle(
  kind: Kind,
  answers: Record<string, number>,
  today: string,
): UntangleResult {
  let score = 0;
  const strengths: string[] = [];
  const warnings: string[] = [];
  for (const q of untangleQuestions) {
    const s = answers[q.id];
    if (s === undefined) continue;
    score += s;
    if (s === 2) strengths.push(q.strength);
    if (s === 0) warnings.push(q.warning);
  }
  const noRespect = answers["un-respect"] === 0;
  const notFreeLong = kind === "other" && (answers["un-time"] ?? 2) < 2;
  const redFlag = noRespect || notFreeLong;
  if (kind === "other")
    warnings.unshift(
      "They're not free to choose you yet, so your future depends on their decision.",
    );
  const path: Path =
    redFlag || score <= 6 ? "step" : score >= 12 && warnings.length <= 1 ? "build" : "ask";
  const d = new Date(`${today}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 21);
  return {
    path,
    score,
    strengths,
    warnings,
    redFlag,
    steps: path === "step" ? pathSteps.step : [...kindSteps[kind], ...pathSteps[path]],
    say: sayBy[path],
    decideBy: d.toISOString().slice(0, 10),
  };
}

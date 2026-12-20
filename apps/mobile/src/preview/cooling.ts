/**
 * The preview's stand-in for the drafting helper (docs/08-super-app-plan.md, "The AI").
 * In the real app the AI reads the writer's draft and suggests a calmer version that only
 * the writer sees. Here simple word patterns show the flow without any AI call.
 */

export interface PatternTag {
  id: string;
  label: string;
  why: string;
  underneath: string;
}

const PATTERNS: (PatternTag & { re: RegExp })[] = [
  {
    id: "general",
    re: /\b(always|never|every time|everytime|hamesha|kabhi nahi)\b/i,
    label: "Always or never",
    why: "“Always” and “never” make your partner defend their whole record instead of hearing this moment.",
    underneath: "Name one specific recent time instead.",
  },
  {
    id: "blame",
    re: /\byou(?:'re| are| were| make| made| don't| do not| did not| didn't| just| only| never| always)\b/i,
    label: "Blame",
    why: "Starting with “you are” or “you did” puts your partner on trial. Starting with what you felt invites them in.",
    underneath: "Try “I felt … when …”.",
  },
  {
    id: "contempt",
    re: /\b(stupid|useless|pathetic|idiot|ridiculous|lazy|selfish|whatever|bakwas|pagal)\b/i,
    label: "Contempt",
    why: "Insults and mockery are the strongest sign a relationship is in trouble, even as a joke in a hot moment.",
    underneath: "Say the need that the insult is covering.",
  },
  {
    id: "dismiss",
    re: /\b(big deal|overreact\w*|calm down|so what|drama|nothing happened)\b/i,
    label: "Dismissing",
    why: "Telling someone their feeling is too big tells them it doesn't count, so it comes back louder.",
    underneath: "Acknowledge the feeling first, even if you see it differently.",
  },
  {
    id: "shutdown",
    re: /\b(i don'?t care|forget it|i'?m done|leave me alone|fine\.?$)\b/i,
    label: "Shutting down",
    why: "Walking away mid-conversation feels like abandonment to the other person.",
    underneath: "If you need a break, say when you'll come back.",
  },
];

export function tagsFor(text: string): PatternTag[] {
  return PATTERNS.filter((p) => p.re.test(text)).map(({ re: _re, ...tag }) => tag);
}

export type Temperature = "calm" | "simmering" | "flooded";

export function temperatureOf(text: string): Temperature {
  const tags = tagsFor(text).length;
  const shouting = (text.match(/!/g)?.length ?? 0) + (/\b[A-Z]{4,}\b/.test(text) ? 2 : 0);
  const score = tags * 2 + shouting;
  return score >= 5 ? "flooded" : score >= 2 ? "simmering" : "calm";
}

export const temperatureText: Record<
  Temperature,
  { label: string; detail: string; color: string }
> = {
  calm: { label: "Calm", detail: "Good moment to keep talking.", color: "#7CC6A6" },
  simmering: {
    label: "Simmering",
    detail: "Words are getting sharper. A softer version may land better.",
    color: "#E9C85A",
  },
  flooded: {
    label: "Flooded",
    detail:
      "This looks like a moment to pause. Twenty minutes apart usually helps more than one more message.",
    color: "#E36F5F",
  },
};

/** A calmer “I” version of a heated message. The writer edits it before anything is sent. */
export function rewrite(text: string): string {
  const topic = /work|office|late|call/i.test(text)
    ? "work runs into our evenings"
    : /money|spend|loan|₹/i.test(text)
      ? "money decisions happen without me"
      : /mother|mom|mummy|father|papa|parents|family|in-law/i.test(text)
        ? "family plans are made without us deciding together"
        : /clean|dishes|kitchen|chores|house/i.test(text)
          ? "the housework falls on me"
          : "this keeps happening";
  return `I'm feeling hurt and a bit alone right now. When ${topic}, I end up feeling like I don't matter much. What I need is for us to decide this together. Could we look at one recent time and work out what would help?`;
}

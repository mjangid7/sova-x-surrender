import type { Audience } from "@surrender/shared/content";

/**
 * Growth lessons: what men often need to learn, what women often need to learn, and what
 * everyone needs as a human being, by age and relationship stage.
 *
 * How the lessons are written:
 * - Patterns, not rules. Each gendered lesson names a common pattern from research or from
 *   how many people in India are raised, never a claim that every man or woman is like this.
 * - The same human core for everyone. "Everyone" lessons are the base of every feed; gendered
 *   lessons sit on top, so nobody gets a narrower app because of their gender.
 * - Partner-neutral words. Lessons say "your partner", so they hold whoever someone loves.
 * - Each lesson ends in something to do today, a line to say, and a question to answer.
 */

export const genders = ["man", "woman"] as const;
export type Gender = (typeof genders)[number];

export type { Audience, GrowthLesson } from "@surrender/shared/content";
export { growthLesson, growthLessons } from "@surrender/shared/content";

export const audienceInfo: Record<
  Audience,
  { label: string; short: string; line: string; color: string }
> = {
  men: {
    label: "For men",
    short: "Men",
    line: "Common patterns many men were raised with, and the skills that were often left out. Patterns, not rules.",
    color: "#9FB4F0",
  },
  women: {
    label: "For women",
    short: "Women",
    line: "Common pressures many women carry, and the skills that protect your voice, safety and freedom. Patterns, not rules.",
    color: "#E8998D",
  },
  everyone: {
    label: "For everyone",
    short: "Everyone",
    line: "What every person needs to learn about love, whoever they are and whoever they love.",
    color: "#7CC6A6",
  },
};

/**
 * A short note on each of the ten principles for men and for women: where the principle
 * most often asks something different of each.
 */
export const principleNotes: Record<number, Record<Gender, string>> = {
  1: {
    man: "Commitment shows in small, daily choices: replying, showing up, keeping your word on the boring things, not only in big promises.",
    woman:
      "Commitment is a choice you both keep making. You can be fully committed and still ask for what you need.",
  },
  2: {
    man: "Contempt often hides in sarcasm and jokes in front of friends. Respect sounds the same in private and in public.",
    woman:
      "Respect yourself in the way you raise problems: a soft start, then a clear request. That is strength, not giving in.",
  },
  3: {
    man: "Trust grows when your partner's word changes your plans. Let them influence you.",
    woman:
      "Trust grows from asking directly. Let your partner show up for what you say, not for what they guess.",
  },
  4: {
    man: "Clear roles mean owning whole jobs at home, noticing and planning included, not waiting to be asked.",
    woman:
      "Agree the roles out loud. Defaults tend to land on women; decide them on purpose instead.",
  },
  5: {
    man: "Shared purpose includes your partner's dreams and career, not only yours.",
    woman: "Keep your own goals inside the shared purpose. Don't shrink your plans to fit.",
  },
  6: {
    man: "Expect to feel, not only to fix. Listening is part of the job.",
    woman: "Expect a partner, not a mind reader. Say what you want, plainly.",
  },
  7: {
    man: "Repair means coming back after a break. Silence isn't calm; returning is.",
    woman:
      "When your partner withdraws, offer a break and a time to come back, instead of chasing.",
  },
  8: {
    man: "Appreciate the invisible work at home out loud. Thank, by name, for ordinary things.",
    woman: "Let yourself receive appreciation, and ask for it when you need it.",
  },
  9: {
    man: "Being the bigger earner doesn't make you the only decider. Open every account.",
    woman: "Know the money and keep something in your own name. It's safety, not distrust.",
  },
  10: {
    man: "With your own family, you speak first, as 'we'. Don't leave your partner to defend themselves.",
    woman:
      "Join a new family without losing your own people, routines and work. Agree the terms first.",
  },
};

import type { Href } from "expo-router";
import {
  bandOf,
  clampAge,
  hash,
  type Situation,
  type Stage,
  type Topic,
} from "@surrender/shared/engine";
import type { IconName } from "@/components/icons";
import { growthLessons, type Audience, type Gender, type GrowthLesson } from "./growth";

/**
 * Personalisation: how gender, age and relationship stage shape what the app shows.
 *
 * The rules, in order:
 * 1. Stage decides what's relevant at all (a single person doesn't get in-law lessons).
 * 2. Age narrows it to what fits this year of life (fertility at 30+, apps in the twenties).
 * 3. Gender adds a layer on top of the shared human core: lessons for men or for women, a
 *    gentle nudge in how the engine's questions, stories and guides are ordered, coach tips
 *    and conversation starters. It never removes the shared content, and someone who
 *    prefers not to say gets the shared core only.
 */

export interface Me {
  gender: Gender | null;
  age: number;
  stage: Stage;
  /** Separated or divorced: lessons about starting again come first. */
  restarting: boolean;
  /** The exact situation; content written for it comes first. */
  situation: Situation;
  /** Has children: parenting and co-parenting items are added. */
  kids: boolean;
}

/** Situations with a partner in daily life, who get the partner tools (Us, hard day, cycle care). */
export const withPartner: readonly Situation[] = ["dating", "relationship", "engaged", "married"];

export const genderInfo: Record<Gender, { label: string; audience: Audience; plural: string }> = {
  man: { label: "Man", audience: "men", plural: "men" },
  woman: { label: "Woman", audience: "women", plural: "women" },
};

function fits(lesson: GrowthLesson, me: Me): boolean {
  const age = clampAge(me.age);
  if (lesson.situations && !lesson.situations.includes(me.situation)) return false;
  if (lesson.withKids && !me.kids) return false;
  return lesson.ages[0] <= age && age <= lesson.ages[1] && lesson.stages.includes(me.stage);
}

/** Best fit first: restart lessons for people starting again, then narrow age ranges. */
function order(lessons: GrowthLesson[], me: Me): GrowthLesson[] {
  return lessons
    .map((l, index) => ({
      l,
      index,
      score:
        (l.situations ? -200 : 0) +
        (me.restarting && l.restart ? -100 : 0) +
        (l.ages[1] - l.ages[0]) +
        l.stages.length * 2,
    }))
    .sort((a, b) => a.score - b.score || a.index - b.index)
    .map((x) => x.l);
}

export interface Lessons {
  /** Lessons for the member's gender, empty when they prefer not to say. */
  mine: GrowthLesson[];
  /** The shared human core. */
  everyone: GrowthLesson[];
  /** What people of the other gender are learning at this stage, for understanding. */
  other: GrowthLesson[];
}

export function lessonsFor(me: Me): Lessons {
  const fitting = growthLessons.filter((l) => fits(l, me));
  const own = me.gender ? genderInfo[me.gender].audience : null;
  const otherAudience: Audience | null = own === "men" ? "women" : own === "women" ? "men" : null;
  return {
    mine: own
      ? order(
          fitting.filter((l) => l.for === own),
          me,
        )
      : [],
    everyone: order(
      fitting.filter((l) => l.for === "everyone"),
      me,
    ),
    other: otherAudience
      ? order(
          fitting.filter((l) => l.for === otherAudience),
          me,
        )
      : [],
  };
}

/** Every lesson for one audience at this age and stage, for browsing. */
export function lessonsIn(audience: Audience, me: Me): GrowthLesson[] {
  return order(
    growthLessons.filter((l) => l.for === audience && fits(l, me)),
    me,
  );
}

/**
 * Today's lesson. Alternates by day between the member's own lessons and the shared core,
 * so nobody gets only gendered content. Prefers lessons not yet tried.
 */
export function lessonOfTheDay(me: Me, day: string, tried: readonly string[] = []) {
  const { mine, everyone } = lessonsFor(me);
  const fresh = (list: GrowthLesson[]) => {
    const left = list.filter((l) => !tried.includes(l.id));
    return left.length ? left : list;
  };
  // Lessons written for the member's situation (or for starting again) lead every other day.
  const focus = [...mine, ...everyone].filter((l) => l.situations || (me.restarting && l.restart));
  const useFocus = focus.length > 0 && hash(`${day}:focus`) % 2 === 0;
  const useMine = mine.length > 0 && hash(`${day}:side`) % 3 !== 0;
  const pool = fresh(useFocus ? focus : useMine ? mine : everyone.length ? everyone : mine);
  if (!pool.length) return undefined;
  // Pick from the best-fitting few so the top of the list shows up most.
  const top = pool.slice(0, Math.max(3, Math.ceil(pool.length / 2)));
  return top[hash(`${day}:lesson:${me.age}:${me.stage}:${me.gender ?? "x"}`) % top.length];
}

/** The coach's tip for today: the tip from today's lesson. */
export function coachTip(me: Me, day: string, tried: readonly string[] = []) {
  const lesson = lessonOfTheDay(me, day, tried);
  return lesson ? { text: lesson.tip, lesson } : undefined;
}

/**
 * Topics the engine's questions, stories and guides lean towards for each gender and stage:
 * the same areas the gendered lessons cover. Used to reorder, never to filter.
 */
const focusTopics: Record<Gender, Record<Stage, Topic[]>> = {
  man: {
    exploring: ["self", "wellbeing", "consent", "apps", "friends", "breakup"],
    dating: ["communication", "commitment", "consent", "conflict", "wellbeing"],
    settling: ["communication", "family", "money", "home", "inlaws"],
    committed: ["home", "conflict", "inlaws", "parenting", "intimacy", "wellbeing"],
  },
  woman: {
    exploring: ["self", "safety", "boundaries", "career", "family", "apps"],
    dating: ["safety", "boundaries", "communication", "commitment", "career"],
    settling: ["boundaries", "career", "money", "inlaws", "home", "compatibility"],
    committed: ["home", "inlaws", "money", "wellbeing", "intimacy", "friends"],
  },
};

export function focusFor(me: Me): Topic[] {
  return me.gender ? focusTopics[me.gender][me.stage] : [];
}

/**
 * Nudges items on the member's focus topics a few places up. Stable, and a no-op for
 * someone who prefers not to say, so the engine's best-fit order still leads.
 */
export function lean<T extends { topic: Topic }>(items: readonly T[], me: Me, by = 4): T[] {
  const focus = focusFor(me);
  if (!focus.length) return [...items];
  return items
    .map((item, index) => ({ item, index, score: index - (focus.includes(item.topic) ? by : 0) }))
    .sort((a, b) => a.score - b.score || a.index - b.index)
    .map((x) => x.item);
}

/** Who someone is, in a few words: "Man, 24, dating". */
export function describe(me: Me, stageShort: string): string {
  return [me.gender ? genderInfo[me.gender].label : null, String(me.age), stageShort.toLowerCase()]
    .filter(Boolean)
    .join(", ");
}

/** Where the member's own lessons are headed, for the top of the Growth screen. */
export function pathTitle(me: Me): string {
  if (!me.gender) return "Growing as a person";
  return me.gender === "man" ? "Growing as a man" : "Growing as a woman";
}

const startersBy: Record<Gender | "any", Record<Stage, string[]>> = {
  man: {
    exploring: [
      "I keep getting rejected on apps. What am I doing wrong?",
      "How do I tell if someone's actually interested?",
      "I feel lonely but I don't want to talk about it.",
      "My parents want me to settle down, I'm not ready.",
    ],
    dating: [
      "She says I don't listen. I thought I was helping.",
      "How do I say I want something serious without scaring them?",
      "I shut down when we fight. How do I stop?",
      "I get jealous and I hate it.",
    ],
    settling: [
      "My mother and my fiancée don't get along. Whose side am I on?",
      "How do we split money and home jobs after the wedding?",
      "I'm nervous about being a good husband.",
      "How do I talk to my parents about our decisions?",
    ],
    committed: [
      "We keep fighting about housework.",
      "Work stress is making me short with my family.",
      "We've stopped being close. How do I bring it back?",
      "How do I be a better father without losing us?",
    ],
  },
  woman: {
    exploring: [
      "Everyone keeps asking when I'll get married.",
      "Is this guy's behaviour a red flag?",
      "How do I stay safe on a first date?",
      "I keep attracting the wrong people.",
    ],
    dating: [
      "How do I ask for what I need without a fight?",
      "He goes quiet when we argue. What do I do?",
      "Is it okay to talk about my career plans this early?",
      "I'm not sure this is going anywhere.",
    ],
    settling: [
      "How do I set boundaries with my future in-laws?",
      "Will I be able to keep working after marriage?",
      "How do we split home jobs fairly before we move in?",
      "I'm feeling pressure to say yes to this match.",
    ],
    committed: [
      "I'm carrying most of the home and I'm exhausted.",
      "My in-laws keep interfering. How do I handle it?",
      "I've lost myself since the baby.",
      "How do I talk about intimacy without it getting awkward?",
    ],
  },
  any: {
    exploring: [
      "How do I know what I actually want?",
      "I'm still not over my ex.",
      "How do I handle family pressure to marry?",
      "Dating apps are exhausting me.",
    ],
    dating: [
      "We keep having the same fight.",
      "How do I bring up something that's bothering me?",
      "Is this relationship going somewhere?",
      "How do we balance time with friends and each other?",
    ],
    settling: [
      "What should we talk about before marriage?",
      "Our families disagree about the wedding.",
      "How do we talk about money?",
      "I'm having doubts. Is that normal?",
    ],
    committed: [
      "We feel more like flatmates lately.",
      "How do we fight less about small things?",
      "We never have time for each other.",
      "How do we keep family out of our decisions?",
    ],
  },
};

/** Tap-to-ask conversation starters for Talk. */
/** Starters for situations the stage starters don't fit; they come first. */
const startersBySituation: Partial<Record<Situation, string[]>> = {
  single: [
    "I'm happy single but my family won't stop asking.",
    "How do I stop feeling lonely on weekends?",
  ],
  matchmaking: [
    "How do I say no to a match without upsetting my parents?",
    "What should I ask in the first meeting?",
  ],
  complicated: [
    "We're on and off and I can't let go.",
    "How do I ask what we are without losing them?",
  ],
  engaged: [
    "Our families are fighting about the wedding.",
    "What should we talk about before we get married?",
  ],
  separated: [
    "I don't know if I want a divorce or to try again.",
    "I don't feel safe with my spouse. What do I do?",
  ],
  divorced: ["I feel like a failure since the divorce.", "When is it okay to start dating again?"],
  widowed: [
    "I lost my partner and people say I should move on.",
    "I feel guilty for having a good day.",
  ],
};

const kidStarters: Partial<Record<Situation, string>> = {
  married: "We've stopped being a couple since the kids came.",
  separated: "How do I tell the children we're living apart?",
  divorced: "Every child handover turns into a fight.",
  widowed: "How do I help my children grieve while I'm grieving?",
};

/** Tap-to-ask conversation starters for Talk: situation first, then gender and stage. */
export function startersFor(me: Me): string[] {
  const kid = me.kids ? kidStarters[me.situation] : undefined;
  const own = startersBySituation[me.situation] ?? [];
  const general = me.restarting ? [] : startersBy[me.gender ?? "any"][me.stage];
  const fill = me.restarting ? startersBy.any.exploring : [];
  return [...new Set([...(kid ? [kid] : []), ...own, ...general, ...fill])].slice(0, 4);
}

export interface Tool {
  id: string;
  icon: IconName;
  label: string;
  href: Href;
  color: string;
}

/** Coach tools in the order that fits this stage best. */
const toolOrder: Record<Stage, string[]> = {
  exploring: ["reply", "import", "clarity", "calm", "vent", "second", "lenses", "counsellors"],
  dating: ["reply", "calm", "vent", "clarity", "import", "second", "lenses", "counsellors"],
  settling: ["second", "clarity", "reply", "calm", "vent", "lenses", "import", "counsellors"],
  committed: ["calm", "vent", "clarity", "second", "reply", "lenses", "import", "counsellors"],
};

export function orderTools<T extends { id: string }>(tools: readonly T[], me: Me): T[] {
  const ids = [...toolOrder[me.stage]];
  // "Talk it out" first for men (putting feelings into words), "What can I control?" earlier
  // for women (boundaries); a small nudge, never a hidden tool.
  const lift = me.gender === "man" ? "vent" : me.gender === "woman" ? "clarity" : null;
  if (lift) {
    ids.splice(ids.indexOf(lift), 1);
    ids.splice(1, 0, lift);
  }
  const rank = (id: string) => {
    const i = ids.indexOf(id);
    return i < 0 ? ids.length : i;
  };
  return [...tools].sort((a, b) => rank(a.id) - rank(b.id));
}

export interface Tile {
  icon: IconName;
  label: string;
  href: Href;
  color: string;
}

/** The four quick tiles on Today, picked for stage and gender. */
export function quickTilesFor(
  me: Me,
  colors: { rose: string; sky: string; gold: string; jade: string },
): Tile[] {
  const coupled = withPartner.includes(me.situation);
  const hardDay: Tile = coupled
    ? { icon: "heart", label: "Hard day", href: "/coach/calm", color: colors.rose }
    : { icon: "wind", label: "Calm down", href: "/coach/calm", color: colors.jade };
  const review: Tile = {
    icon: "moon",
    label: "Nightly review",
    href: "/today/review",
    color: colors.sky,
  };
  // Women track their own cycle; partners of someone with a cycle get cycle care. Single
  // men get their growth path instead.
  const cycle: Tile | null =
    me.gender === "woman"
      ? { icon: "flower", label: "My cycle", href: "/grow/cycle", color: colors.rose }
      : coupled
        ? { icon: "flower", label: "Cycle care", href: "/grow/cycle", color: colors.rose }
        : null;
  const growth: Tile = { icon: "sprout", label: "Grow", href: "/growth", color: colors.jade };
  const checkup: Tile = { icon: "check", label: "Check-up", href: "/checkup", color: colors.gold };
  return [hardDay, checkup, cycle ?? growth, review];
}

/** The age band, for tests and labels. */
export const bandFor = (me: Me) => bandOf(me.age);

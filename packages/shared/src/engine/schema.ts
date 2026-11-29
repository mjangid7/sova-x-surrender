import { z } from "zod";

/**
 * The life-stage content engine: research-backed questions, illustrated stories and
 * "what to do" guides for every age from 18 to 40 and every relationship stage. The data
 * lives in ./data as JSON; this file is its contract.
 */

export const MIN_AGE = 18;
export const MAX_AGE = 40;

/** Where someone is right now. Members pick it, and the app asks again every few weeks. */
export const stages = ["exploring", "dating", "settling", "committed"] as const;
export const stage = z.enum(stages);
export type Stage = z.infer<typeof stage>;

/**
 * Where someone is, in more detail than the four stages. Each situation belongs to one stage
 * (for the generic feed) and can have items of its own: content with a `situations` list is
 * shown only to people in those situations, on top of the generic items for their stage.
 */
export const situations = [
  "single", // single, not looking right now
  "looking", // single and looking: apps, friends, meeting people
  "matchmaking", // ready to marry: introductions, families, matches
  "dating", // seeing someone, early days
  "relationship", // in a steady relationship
  "complicated", // situationship, on and off, on a break
  "engaged",
  "married",
  "separated",
  "divorced",
  "widowed",
] as const;
export const situation = z.enum(situations);
export type Situation = z.infer<typeof situation>;

export const topics = [
  "self", // identity, self-worth, values, loneliness
  "apps", // dating apps, talking stage, texting
  "attraction", // crushes, chemistry, first dates
  "communication",
  "conflict",
  "boundaries",
  "consent",
  "safety", // red flags, control, abuse, online safety
  "breakup", // rejection, ghosting, heartbreak, moving on
  "attachment",
  "family", // parents, marriage pressure, caste, religion
  "inlaws",
  "money",
  "career",
  "friends",
  "intimacy", // desire, sex, touch, closeness
  "trust", // jealousy, infidelity, privacy
  "commitment", // DTR, situationships, moving in, proposal
  "compatibility", // choosing a partner, arranged introductions
  "home", // chores, mental load, living together
  "parenting", // deciding about children, new parents
  "wellbeing", // mental health, stress, body
  "distance", // long distance, different cities
] as const;
export const topic = z.enum(topics);
export type Topic = z.infer<typeof topic>;

const age = z.number().int().min(MIN_AGE).max(MAX_AGE);
/** Inclusive age range the item is written for. */
export const ages = z
  .tuple([age, age])
  .refine(([a, b]) => a <= b, "Age range must run low to high");

const id = z.string().regex(/^[a-z0-9][a-z0-9-]{2,79}$/, "Lower-case words joined by dashes");
const text = z.string().trim().min(3);
const sourceIds = z.array(id).min(1);

export const sourceKinds = ["book", "paper", "survey", "report", "article", "tradition"] as const;

export const source = z.object({
  id,
  kind: z.enum(sourceKinds),
  author: text,
  title: text,
  year: z.number().int().min(-1500).max(2026),
  publisher: z.string().optional(),
  url: z.url().optional(),
  /** What the app takes from it, in a sentence. */
  note: text,
});
export type Source = z.infer<typeof source>;

/** What life tends to look like at one age, for today's generation in India. */
export const yearProfile = z.object({
  age,
  headline: text,
  life: text,
  pressures: z.array(text).min(3),
  hopes: z.array(text).min(2),
  /** What people this age actually ask, in their words. */
  asks: z.array(text).min(4),
  /** What the coach should teach at this age. */
  coachFocus: z.array(text).min(3),
  stages: z.object({
    exploring: text,
    dating: text,
    settling: text,
    committed: text,
  }),
  facts: z.array(z.object({ text, sourceIds })).min(1),
  sourceIds,
});
export type YearProfile = z.infer<typeof yearProfile>;

export const questionKinds = ["self", "partner", "date", "family", "friends"] as const;

/** A question for the feed: to reflect on alone, ask a date or partner, or talk over with family. */
export const question = z.object({
  id,
  ages,
  stages: z.array(stage).min(1),
  /** Only for people in these situations. Leave out for everyone at the stage. */
  situations: z.array(situation).min(1).optional(),
  /** Only for people who have children. */
  withKids: z.literal(true).optional(),
  topic,
  kind: z.enum(questionKinds),
  /** 1 light, 2 real, 3 deep. */
  depth: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  text,
  /** The same question in everyday Hinglish (Roman script). */
  hinglish: text.optional(),
  /** Why this question matters, from the research. */
  why: text,
  sourceIds,
});
export type Question = z.infer<typeof question>;

export const props = [
  "phone",
  "food",
  "suitcase",
  "money",
  "laptop",
  "tea",
  "baby",
  "car",
  "flowers",
  "tv",
] as const;

const frame = z.object({
  kicker: text,
  /** May be empty when the dialogue tells the moment. */
  caption: z.string(),
  lines: z
    .array(z.object({ who: text, text: z.string().trim().min(1), side: z.enum(["left", "right"]) }))
    .optional(),
  prop: z.enum(props).optional(),
  mood: z.enum(["close", "apart"]).optional(),
  third: z.boolean().optional(),
});

/** The "what to do" output: a plan someone can act on today. */
export const advice = z.object({
  /** One-line answer. */
  short: text,
  steps: z.array(text).min(3).max(7),
  /** Words to actually say or send. */
  say: z.array(text).min(1),
  avoid: z.array(text).min(1),
  redFlags: z.array(text).optional(),
  /** When to involve a counsellor, doctor, helpline or trusted adult. */
  getHelp: text.optional(),
});
export type Advice = z.infer<typeof advice>;

/** A short illustrated story with its lesson, a plan, and a line to practise out loud. */
export const story = z.object({
  id,
  ages,
  stages: z.array(stage).min(1),
  /** Only for people in these situations. Leave out for everyone at the stage. */
  situations: z.array(situation).min(1).optional(),
  /** Only for people who have children. */
  withKids: z.literal(true).optional(),
  topic,
  title: text,
  hook: text,
  /** Left and right characters in the scene. Not always a couple: friends, a parent, a date. */
  cast: z.tuple([text, text]),
  frames: z.array(frame).min(3).max(7),
  lesson: z.object({
    heard: z.string().trim().min(1),
    meant: text,
    title: text,
    insight: text,
    fact: z.object({ value: text, text }).optional(),
    tryThis: text,
  }),
  guide: advice,
  practice: z.object({ as: text, line: text, skill: text, tip: text }),
  sourceIds,
});
export type Story = z.infer<typeof story>;

/** A question people bring to the coach, with the guide to what to do. */
export const guide = advice.extend({
  id,
  ages,
  stages: z.array(stage).min(1),
  /** Only for people in these situations. Leave out for everyone at the stage. */
  situations: z.array(situation).min(1).optional(),
  /** Only for people who have children. */
  withKids: z.literal(true).optional(),
  topic,
  /** The situation, in the member's words. */
  ask: text,
  hinglishAsk: text.optional(),
  /** What the research says, in two or three sentences. */
  why: text,
  sourceIds,
});
export type Guide = z.infer<typeof guide>;

/** One dataset file in ./data. */
export const pack = z.object({
  questions: z.array(question).default([]),
  stories: z.array(story).default([]),
  guides: z.array(guide).default([]),
  sources: z.array(source).default([]),
  years: z.array(yearProfile).default([]),
});
export type Pack = z.infer<typeof pack>;
export type PackInput = z.input<typeof pack>;

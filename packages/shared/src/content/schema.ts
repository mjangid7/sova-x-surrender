import { z } from "zod";
import {
  ages,
  guide,
  question,
  situation,
  source,
  stage,
  story,
  topic,
  yearProfile,
} from "../engine/schema";

/** A growth lesson: one pattern to learn, by audience, age and stage, with things to do today. */
export const audiences = ["men", "women", "everyone"] as const;
export type Audience = (typeof audiences)[number];

const text = z.string().trim().min(3);

export const growthLesson = z.object({
  id: z.string().regex(/^[a-z0-9][a-z0-9-]{2,79}$/, "Lower-case words joined by dashes"),
  for: z.enum(audiences),
  stages: z.array(stage).min(1),
  /** Inclusive age range the lesson is written for. */
  ages,
  topic,
  title: text,
  /** One line for a card. */
  hook: text,
  /** The lesson itself, in two or three sentences. */
  insight: text,
  /** What the research says, plainly. */
  why: text,
  /** One thing to do today. */
  tryThis: text,
  /** Words to actually say or send. */
  say: text,
  /** A private question to answer. */
  ask: text,
  /** The coach's one-line tip, shown on Today and in Talk. */
  tip: text,
  source: text,
  /** Written for people starting again after a breakup, separation or divorce. */
  restart: z.boolean().optional(),
  /** Only for people in these situations. */
  situations: z.array(situation).min(1).optional(),
  /** Only for people with children. */
  withKids: z.literal(true).optional(),
});
export type GrowthLesson = z.infer<typeof growthLesson>;

/** Every kind of content the database holds, with the schema each item must pass. */
export const contentSchemas = {
  story,
  guide,
  question,
  source,
  year: yearProfile,
  growth: growthLesson,
} as const;

export type ContentKind = keyof typeof contentSchemas;
export const contentKinds = Object.keys(contentSchemas) as ContentKind[];

export const contentKindNames: Record<ContentKind, string> = {
  story: "Stories",
  guide: "Guides",
  question: "Questions",
  source: "Sources",
  year: "Year profiles",
  growth: "Growth lessons",
};

export const isContentKind = (value: string): value is ContentKind => value in contentSchemas;

/** An item's id: its own id, or `age-NN` for a year profile. */
export function contentId(kind: ContentKind, data: unknown): string {
  const d = data as { id?: unknown; age?: unknown };
  return kind === "year" ? `age-${String(d.age)}` : String(d.id);
}

/** A short label for lists: the title, question or name. */
export function contentLabel(data: unknown): string {
  const d = (data ?? {}) as Record<string, unknown>;
  for (const key of ["title", "text", "ask", "headline", "name"]) {
    const v = d[key];
    if (typeof v === "string" && v) return v;
  }
  return "";
}

export type ContentCheck = { ok: true; data: unknown } | { ok: false; errors: string[] };

/** Checks an item against its kind's schema, and that its id matches the one it is saved as. */
export function checkContent(kind: ContentKind, id: string, data: unknown): ContentCheck {
  const parsed = contentSchemas[kind].safeParse(data);
  if (!parsed.success)
    return {
      ok: false,
      errors: parsed.error.issues.map((i) => `${i.path.join(".") || "(item)"}: ${i.message}`),
    };
  const own = contentId(kind, parsed.data);
  if (own !== id) return { ok: false, errors: [`id: this item's id is ${own}, not ${id}`] };
  return { ok: true, data: parsed.data };
}

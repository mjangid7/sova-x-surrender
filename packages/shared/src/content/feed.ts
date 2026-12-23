import { z } from "zod";
import coachCacheData from "./feed/coach-cache.json";
import manifestData from "./feed/index.json";
import communicationItems from "./feed/items/communication-conflict-trust-jealousy.json";
import familyItems from "./feed/items/family-money-parenting-distance.json";
import intimacyItems from "./feed/items/intimacy-boundaries-digital-mentalhealth.json";
import premaritalItems from "./feed/items/premarital-newlywed-longterm-grief.json";

/**
 * The relationships content database: seed items for the Today/Learn feed and a compact
 * retrieval cache for the AI coach, as JSON under ./feed (see ./feed/README.md). The data
 * files are checked against the schemas below by the feed test, so the app reads them
 * without parsing, the same way the engine data is read.
 *
 * Every item starts as `needs_human_review`. Serving is hard-gated on
 * `review_status === "approved"`: the member-facing accessors below (feedItems, feedItem,
 * coachCacheEntry) return nothing for unreviewed, in-review or rejected items. The
 * `preview*` accessors skip the gate for internal review tooling only and must never be
 * wired to a member-facing surface.
 *
 * This module is deliberately not re-exported from ./index: importing it pulls the whole
 * corpus into the bundle, so consumers opt in via `@sova/shared/content/feed`.
 */

export const feedItemTypes = [
  "story",
  "principle",
  "practice",
  "prompt",
  "myth_fact",
  "script",
] as const;
export const feedItemType = z.enum(feedItemTypes);
export type FeedItemType = z.infer<typeof feedItemType>;

/** Where the member is in their relationship life; long_distance and rebuild are overlays. */
export const feedLifeStages = [
  "single",
  "dating",
  "engaged",
  "newlywed",
  "established",
  "parents",
  "long_distance",
  "rebuild",
] as const;
export const feedLifeStage = z.enum(feedLifeStages);
export type FeedLifeStage = z.infer<typeof feedLifeStage>;

export const relationshipContexts = [
  "solo",
  "dating",
  "premarital",
  "married",
  "couple",
  "family",
  "separated",
] as const;
export const relationshipContext = z.enum(relationshipContexts);
export type RelationshipContext = z.infer<typeof relationshipContext>;

/** The 16 editorial themes; an item's first theme is its primary one. */
export const feedThemes = [
  "communication",
  "conflict_repair",
  "intimacy",
  "trust",
  "family_inlaws",
  "money",
  "parenting",
  "long_distance",
  "premarital",
  "newlywed",
  "long_term",
  "boundaries",
  "jealousy",
  "grief_loss",
  "mental_health_support",
  "digital_habits",
] as const;
export const feedTheme = z.enum(feedThemes);
export type FeedTheme = z.infer<typeof feedTheme>;

export const feedDifficulties = ["gentle", "moderate", "deep"] as const;
export const feedDifficulty = z.enum(feedDifficulties);
export type FeedDifficulty = z.infer<typeof feedDifficulty>;

export const feedSafetyFlags = [
  "crisis",
  "abuse",
  "self_harm",
  "violence",
  "medical",
  "legal",
  "none",
] as const;
export const feedSafetyFlag = z.enum(feedSafetyFlags);
export type FeedSafetyFlag = z.infer<typeof feedSafetyFlag>;

export const feedReviewStatuses = [
  "needs_human_review",
  "in_review",
  "approved",
  "rejected",
] as const;
export const feedReviewStatus = z.enum(feedReviewStatuses);
export type FeedReviewStatus = z.infer<typeof feedReviewStatus>;

export const feedItemSources = [
  "ai_generated",
  "human_written",
  "ai_generated_human_edited",
] as const;
export const feedItemSource = z.enum(feedItemSources);
export type FeedItemSource = z.infer<typeof feedItemSource>;

const unique = <T>(values: readonly T[]): boolean => new Set(values).size === values.length;
const uniqueList = <T extends z.ZodType>(item: T, min: number, max?: number) => {
  const list = max === undefined ? z.array(item).min(min) : z.array(item).min(min).max(max);
  return list.refine(unique, "values must be unique");
};

const stringList = z.array(z.string().min(5)).min(2).max(5);

/** The coach grounding fields carried by every item; coach-cache.json is these, by id. */
export const coachCacheFields = z.strictObject({
  key_takeaways: stringList,
  common_user_questions: stringList,
  coach_talking_points: stringList,
  do: stringList,
  dont: stringList,
});
export type CoachCacheFields = z.infer<typeof coachCacheFields>;

/** One entry of coach-cache.json: the grounding fields plus enough metadata to match on. */
export const coachCacheEntrySchema = coachCacheFields.extend({
  title: z.string().min(3).max(120),
  themes: uniqueList(feedTheme, 1, 3),
  life_stages: uniqueList(feedLifeStage, 1),
  safety_flags: uniqueList(feedSafetyFlag, 1),
});
export type CoachCacheEntry = z.infer<typeof coachCacheEntrySchema>;

const localised = z.strictObject({
  title: z.string().min(3),
  summary: z.string().min(10),
});

const slug = z.string().regex(/^[a-z0-9][a-z0-9-]{2,79}$/, "Lower-case words joined by dashes");

/**
 * One feed/coach content item. Mirrors ./feed/schema.json (the JSON Schema the editorial
 * validator uses); keep the two in step.
 */
export const feedItemSchema = z.strictObject({
  id: slug,
  slug,
  type: feedItemType,
  title: z.string().min(3).max(120),
  body: z.string().min(200),
  summary: z.string().min(20).max(320),
  life_stages: uniqueList(feedLifeStage, 1),
  relationship_contexts: uniqueList(relationshipContext, 1),
  themes: uniqueList(feedTheme, 1, 3),
  tags: uniqueList(z.string().min(2), 3, 6),
  language: z.strictObject({ en: localised, hinglish: localised }),
  reading_minutes: z.number().int().min(1).max(6),
  difficulty: feedDifficulty,
  coach_cache: coachCacheFields,
  related_ids: uniqueList(z.string(), 0),
  safety_flags: uniqueList(feedSafetyFlag, 1),
  source: feedItemSource,
  version: z.number().int().min(1),
  review_status: feedReviewStatus,
});
export type FeedItem = z.infer<typeof feedItemSchema>;

/** One row of the manifest's item directory (./feed/index.json). */
export interface FeedManifestItem {
  id: string;
  slug: string;
  type: FeedItemType;
  title: string;
  themes: FeedTheme[];
  life_stages: FeedLifeStage[];
  difficulty: FeedDifficulty;
  reading_minutes: number;
  safety_flags: FeedSafetyFlag[];
  review_status: FeedReviewStatus;
}

/** The corpus manifest: counts plus the item directory. Derived; never hand-edit. */
export interface FeedManifest {
  name: string;
  version: number;
  generated_at: string;
  source: string;
  review_status: FeedReviewStatus;
  total_items: number;
  counts: {
    by_type: Record<string, number>;
    by_primary_theme: Record<string, number>;
    by_life_stage: Record<string, number>;
  };
  files: string[];
  schema: string;
  coach_cache: string;
  items: FeedManifestItem[];
}

const itemFiles = [communicationItems, familyItems, intimacyItems, premaritalItems].map(
  (file) => file as unknown as FeedItem[],
);

/**
 * The raw bundled corpus, including items no human has reviewed yet. Never serve this
 * directly to members; use feedItems / feedItem / coachCacheEntry, which apply the
 * review gate. This is for review tooling, tests and one-time import.
 */
export const bundledFeedItems: readonly FeedItem[] = itemFiles.flat();

/** The raw coach cache by item id, unreviewed entries included. Gate via coachCacheEntry. */
export const bundledCoachCache: Readonly<Record<string, CoachCacheEntry>> =
  coachCacheData as unknown as Record<string, CoachCacheEntry>;

export const feedManifest: FeedManifest = manifestData as unknown as FeedManifest;

/** The hard gate: only a human-approved item may be served to a member. */
export const isServableFeedItem = (item: FeedItem): boolean => item.review_status === "approved";

/**
 * A feed selection. Each field, when given, keeps items matching any of its values;
 * fields combine (an item must match every field given). Empty means no restriction.
 */
export interface FeedFilter {
  lifeStages?: readonly FeedLifeStage[];
  themes?: readonly FeedTheme[];
  types?: readonly FeedItemType[];
  contexts?: readonly RelationshipContext[];
}

function matchesFeedFilter(item: FeedItem, filter: FeedFilter): boolean {
  const { lifeStages, themes, types, contexts } = filter;
  if (lifeStages?.length && !item.life_stages.some((s) => lifeStages.includes(s))) return false;
  if (themes?.length && !item.themes.some((t) => themes.includes(t))) return false;
  if (types?.length && !types.includes(item.type)) return false;
  if (contexts?.length && !item.relationship_contexts.some((c) => contexts.includes(c)))
    return false;
  return true;
}

/**
 * Feed items a member may be served: approved items only, narrowed by the filter.
 * Until human review approves items this returns an empty list, by design.
 */
export function feedItems(
  filter: FeedFilter = {},
  items: readonly FeedItem[] = bundledFeedItems,
): FeedItem[] {
  return items.filter((item) => isServableFeedItem(item) && matchesFeedFilter(item, filter));
}

/**
 * Internal preview: every item matching the filter, reviewed or not. For review tooling
 * and internal accounts only; never serve the result to members.
 */
export function previewFeedItems(
  filter: FeedFilter = {},
  items: readonly FeedItem[] = bundledFeedItems,
): FeedItem[] {
  return items.filter((item) => matchesFeedFilter(item, filter));
}

/** One servable item by id; undefined when missing or not approved. */
export function feedItem(
  id: string,
  items: readonly FeedItem[] = bundledFeedItems,
): FeedItem | undefined {
  const item = items.find((i) => i.id === id);
  return item && isServableFeedItem(item) ? item : undefined;
}

/** Internal preview lookup by id, ignoring review status. Never serve to members. */
export function previewFeedItem(
  id: string,
  items: readonly FeedItem[] = bundledFeedItems,
): FeedItem | undefined {
  return items.find((i) => i.id === id);
}

/**
 * Coach grounding for one item, gated on the item being approved: an unreviewed item's
 * takeaways must not reach the coach prompt either. Shared editorial cache only, never
 * member data; the crisis pre-check still runs before any model call.
 */
export function coachCacheEntry(
  id: string,
  items: readonly FeedItem[] = bundledFeedItems,
  cache: Readonly<Record<string, CoachCacheEntry>> = bundledCoachCache,
): CoachCacheEntry | undefined {
  return feedItem(id, items) ? cache[id] : undefined;
}

/** Internal preview coach lookup, ignoring review status. Never use for members. */
export function previewCoachCacheEntry(
  id: string,
  cache: Readonly<Record<string, CoachCacheEntry>> = bundledCoachCache,
): CoachCacheEntry | undefined {
  return cache[id];
}

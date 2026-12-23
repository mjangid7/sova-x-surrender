import { describe, expect, it } from "vitest";
import {
  bundledCoachCache,
  bundledFeedItems,
  coachCacheEntry,
  coachCacheEntrySchema,
  feedItem,
  feedItems,
  feedItemSchema,
  feedManifest,
  isServableFeedItem,
  previewCoachCacheEntry,
  previewFeedItem,
  previewFeedItems,
  type FeedItem,
} from "../src/content/feed";

describe("relationships feed content", () => {
  it("ships a corpus that matches its manifest, and every item passes its schema", () => {
    expect(bundledFeedItems.length).toBe(feedManifest.total_items);
    expect(new Set(bundledFeedItems.map((i) => i.id))).toEqual(
      new Set(feedManifest.items.map((i) => i.id)),
    );
    const failing = bundledFeedItems.filter((i) => !feedItemSchema.safeParse(i).success);
    expect(failing.map((i) => i.id)).toEqual([]);
  });

  it("has unique ids, slug equal to id, and related ids that resolve", () => {
    const ids = bundledFeedItems.map((i) => i.id);
    expect(new Set(ids).size).toBe(ids.length);
    const known = new Set(ids);
    for (const item of bundledFeedItems) {
      expect(item.slug).toBe(item.id);
      for (const related of item.related_ids) {
        expect(known.has(related)).toBe(true);
        expect(related).not.toBe(item.id);
      }
    }
  });

  it("carries all three helplines in every safety-flagged item", () => {
    const flagged = bundledFeedItems.filter((i) =>
      i.safety_flags.some((f) =>
        ["crisis", "abuse", "self_harm", "violence", "medical"].includes(f),
      ),
    );
    expect(flagged.length).toBeGreaterThan(0);
    for (const item of flagged) {
      expect(item.body).toContain("14416");
      expect(item.body).toContain("112");
      expect(item.body).toContain("181");
    }
  });

  it("keeps the coach cache in step with the items it was derived from", () => {
    expect(new Set(Object.keys(bundledCoachCache))).toEqual(
      new Set(bundledFeedItems.map((i) => i.id)),
    );
    for (const item of bundledFeedItems) {
      const entry = bundledCoachCache[item.id];
      if (!entry) throw new Error(`no coach cache entry for ${item.id}`);
      expect(coachCacheEntrySchema.safeParse(entry).success).toBe(true);
      expect(entry.title).toBe(item.title);
      expect(entry.themes).toEqual(item.themes);
      expect(entry.life_stages).toEqual(item.life_stages);
      expect(entry.safety_flags).toEqual(item.safety_flags);
      const {
        title: _title,
        themes: _themes,
        life_stages: _stages,
        safety_flags: _flags,
        ...fields
      } = entry;
      expect(fields).toEqual(item.coach_cache);
    }
  });

  it("serves nothing that a human has not approved", () => {
    const approved = bundledFeedItems.filter(isServableFeedItem);
    expect(feedItems()).toEqual(approved);
    for (const item of feedItems()) expect(item.review_status).toBe("approved");
    const unreviewed = bundledFeedItems.find((i) => !isServableFeedItem(i));
    if (!unreviewed) throw new Error("expected at least one unapproved item in the seed corpus");
    expect(feedItem(unreviewed.id)).toBeUndefined();
    expect(coachCacheEntry(unreviewed.id)).toBeUndefined();
    // The internal preview path still sees it, for review tooling.
    expect(previewFeedItem(unreviewed.id)?.id).toBe(unreviewed.id);
    expect(previewCoachCacheEntry(unreviewed.id)?.title).toBe(unreviewed.title);
    expect(feedItem("no-such-item")).toBeUndefined();
    expect(coachCacheEntry("no-such-item")).toBeUndefined();
  });

  it("serves an item once approved, and only then, including its coach cache", () => {
    const seed = bundledFeedItems[0];
    if (!seed) throw new Error("no seed item");
    const byStatus = (review_status: FeedItem["review_status"]): FeedItem => ({
      ...seed,
      id: `test-${review_status.replaceAll("_", "-")}`,
      slug: `test-${review_status.replaceAll("_", "-")}`,
      review_status,
    });
    const items = [
      byStatus("needs_human_review"),
      byStatus("in_review"),
      byStatus("approved"),
      byStatus("rejected"),
    ];
    const cache = Object.fromEntries(
      items.map((i) => [
        i.id,
        {
          ...i.coach_cache,
          title: i.title,
          themes: i.themes,
          life_stages: i.life_stages,
          safety_flags: i.safety_flags,
        },
      ]),
    );
    expect(feedItems({}, items).map((i) => i.id)).toEqual(["test-approved"]);
    expect(feedItem("test-approved", items)?.review_status).toBe("approved");
    expect(feedItem("test-rejected", items)).toBeUndefined();
    expect(coachCacheEntry("test-approved", items, cache)?.title).toBe(seed.title);
    expect(coachCacheEntry("test-in-review", items, cache)).toBeUndefined();
    expect(previewFeedItems({}, items)).toHaveLength(items.length);
  });

  it("filters preview items by life stage, theme, type and context", () => {
    expect(previewFeedItems()).toHaveLength(bundledFeedItems.length);
    expect(previewFeedItems({ lifeStages: ["dating"] })).toHaveLength(
      feedManifest.counts.by_life_stage["dating"] ?? -1,
    );
    expect(previewFeedItems({ types: ["practice"] })).toHaveLength(
      feedManifest.counts.by_type["practice"] ?? -1,
    );
    const communication = previewFeedItems({ themes: ["communication"] });
    expect(communication.length).toBeGreaterThan(0);
    for (const item of communication) expect(item.themes).toContain("communication");
    const datingCommunication = previewFeedItems({
      lifeStages: ["dating"],
      themes: ["communication"],
    });
    expect(datingCommunication).toEqual(
      communication.filter((i) => i.life_stages.includes("dating")),
    );
    expect(datingCommunication.length).toBeLessThan(communication.length);
    const solo = previewFeedItems({ contexts: ["solo"] });
    expect(solo.length).toBeGreaterThan(0);
    for (const item of solo) expect(item.relationship_contexts).toContain("solo");
    // Any-of within a field: two stages together cover at least each one alone.
    const either = previewFeedItems({ lifeStages: ["single", "rebuild"] });
    expect(either.length).toBeGreaterThanOrEqual(
      previewFeedItems({ lifeStages: ["single"] }).length,
    );
    expect(either.length).toBeGreaterThanOrEqual(
      previewFeedItems({ lifeStages: ["rebuild"] }).length,
    );
  });

  it("applies the same filtering behind the gate", () => {
    const seed = bundledFeedItems.find((i) => i.life_stages.includes("dating"));
    if (!seed) throw new Error("no dating item");
    const approved: FeedItem = { ...seed, review_status: "approved" };
    expect(feedItems({ lifeStages: ["dating"] }, [approved])).toEqual([approved]);
    expect(feedItems({ lifeStages: ["parents"] }, [approved])).toEqual(
      approved.life_stages.includes("parents") ? [approved] : [],
    );
    expect(feedItems({ themes: ["grief_loss"] }, [approved])).toEqual(
      approved.themes.includes("grief_loss") ? [approved] : [],
    );
  });
});

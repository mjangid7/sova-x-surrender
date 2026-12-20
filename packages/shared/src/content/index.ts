import { bundledPack, engine, reindexEngine } from "../engine/index";
import { bundledGrowthLessons } from "./growth-lessons";
import { checkContent, contentKinds, type ContentKind, type GrowthLesson } from "./schema";

export * from "./schema";

/**
 * Stories, guides, questions, sources, year profiles and growth lessons. The database holds
 * the live copy, edited on the website's admin page. The app ships the copy below so it works
 * offline and on first launch, then applies what changed since (applyContent).
 */

export interface ContentItem {
  kind: ContentKind;
  id: string;
  data: unknown;
}

/** Growth lessons as the app shows them now: the bundled copy plus downloaded changes. */
export const growthLessons: GrowthLesson[] = [...bundledGrowthLessons];
let growthById = new Map(growthLessons.map((l) => [l.id, l]));
export const growthLesson = (id: string): GrowthLesson | undefined => growthById.get(id);

/** Every item the app ships with, for the admin page's one-time import. */
export function bundledContent(): ContentItem[] {
  const pack = bundledPack();
  return [
    ...pack.stories.map((data) => ({ kind: "story" as const, id: data.id, data })),
    ...pack.guides.map((data) => ({ kind: "guide" as const, id: data.id, data })),
    ...pack.questions.map((data) => ({ kind: "question" as const, id: data.id, data })),
    ...pack.sources.map((data) => ({ kind: "source" as const, id: data.id, data })),
    ...pack.years.map((data) => ({ kind: "year" as const, id: `age-${data.age}`, data })),
    ...bundledGrowthLessons.map((data) => ({ kind: "growth" as const, id: data.id, data })),
  ];
}

const lists: { [K in ContentKind]: { list: unknown[]; key: (item: never) => string } } = {
  story: { list: engine.stories, key: (s: { id: string }) => s.id },
  guide: { list: engine.guides, key: (g: { id: string }) => g.id },
  question: { list: engine.questions, key: (q: { id: string }) => q.id },
  source: { list: engine.sources, key: (s: { id: string }) => s.id },
  year: { list: engine.years, key: (y: { age: number }) => `age-${y.age}` },
  growth: { list: growthLessons, key: (l: { id: string }) => l.id },
};

/** A downloaded change: the item's new data, or null when it was unpublished. */
export interface ContentChange {
  kind: string;
  id: string;
  data: unknown;
}

/**
 * Applies downloaded changes to the lists the app reads. An item that fails its schema is
 * skipped (the shipped copy stays), so a bad edit can't break the app. Returns how many
 * changes were applied.
 */
export function applyContent(changes: readonly ContentChange[]): number {
  let applied = 0;
  for (const change of changes) {
    if (!(contentKinds as string[]).includes(change.kind)) continue;
    const kind = change.kind as ContentKind;
    const { list, key } = lists[kind];
    const at = list.findIndex((item) => key(item as never) === change.id);
    if (change.data === null) {
      if (at >= 0) list.splice(at, 1);
      applied++;
      continue;
    }
    const checked = checkContent(kind, change.id, change.data);
    if (!checked.ok) continue;
    if (at >= 0) list[at] = checked.data;
    else list.push(checked.data);
    applied++;
  }
  if (applied) {
    reindexEngine();
    growthById = new Map(growthLessons.map((l) => [l.id, l]));
  }
  return applied;
}

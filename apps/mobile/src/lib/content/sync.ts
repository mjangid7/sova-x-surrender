import { applyContent, type ContentChange } from "@surrender/shared/content";

/**
 * Keeps the app's stories, guides, questions and lessons up to date with the database
 * without an app release. The app ships a full copy; this downloads only what changed since
 * the last visit, keeps it on the phone, and applies it at start-up (so it works offline).
 */

export interface ContentPage {
  kind: string;
  id: string;
  data: unknown;
  rev: number;
}

export interface ContentCache {
  /** The last change number seen. */
  rev: number;
  /** When the database was last asked, as epoch milliseconds. */
  checkedAt: number;
  /** "kind/id" to the item's data, or null for an item that was unpublished. */
  items: Record<string, unknown>;
}

export interface ContentSyncDeps {
  /** One page of changes after `after` (core.content_changes). */
  fetchPage(after: number): Promise<ContentPage[]>;
  load(): Promise<string | null>;
  save(text: string): Promise<void>;
  now(): number;
}

/** How often to ask the database. Content changes rarely, and most asks return nothing. */
export const CHECK_EVERY_MS = 6 * 60 * 60 * 1000;
const PAGE = 1000;
const MAX_PAGES = 50;

const empty = (): ContentCache => ({ rev: 0, checkedAt: 0, items: {} });

function parse(text: string | null): ContentCache {
  if (!text) return empty();
  try {
    const value = JSON.parse(text) as Partial<ContentCache>;
    if (typeof value.rev !== "number" || typeof value.items !== "object" || !value.items)
      return empty();
    return { rev: value.rev, checkedAt: Number(value.checkedAt) || 0, items: value.items };
  } catch {
    return empty();
  }
}

function changesOf(items: Record<string, unknown>): ContentChange[] {
  return Object.entries(items).map(([key, data]) => {
    const slash = key.indexOf("/");
    return { kind: key.slice(0, slash), id: key.slice(slash + 1), data };
  });
}

/** Applies what the phone already has. Call once at start-up, before screens read content. */
export async function applySaved(deps: Pick<ContentSyncDeps, "load">): Promise<ContentCache> {
  const cache = parse(await deps.load());
  applyContent(changesOf(cache.items));
  return cache;
}

/**
 * Downloads and applies changes when the last check is older than CHECK_EVERY_MS (or when
 * forced). A failed download leaves the saved copy as it was. Returns how many items changed.
 */
export async function syncContent(
  deps: ContentSyncDeps,
  cache: ContentCache,
  force = false,
): Promise<number> {
  if (!force && deps.now() - cache.checkedAt < CHECK_EVERY_MS) return 0;
  const fresh: Record<string, unknown> = {};
  let rev = cache.rev;
  for (let page = 0; page < MAX_PAGES; page++) {
    const rows = await deps.fetchPage(rev);
    for (const row of rows) {
      fresh[`${row.kind}/${row.id}`] = row.data ?? null;
      rev = Math.max(rev, row.rev);
    }
    if (rows.length < PAGE) break;
  }
  const changed = applyContent(changesOf(fresh));
  cache.items = { ...cache.items, ...fresh };
  cache.rev = rev;
  cache.checkedAt = deps.now();
  await deps.save(JSON.stringify(cache));
  return changed;
}

import type { ContentKind } from "@surrender/shared/content";

export interface ContentRow {
  id: string;
  label: string;
  published: boolean;
  version: number;
  updated_at: string;
  updated_by: string;
}

export interface ContentRecord {
  data: unknown;
  published: boolean;
  version: number;
  updated_at: string;
  updated_by: string;
}

export type ContentRevision = ContentRecord;

/** Where the admin page reads and writes content (core.content_* functions). */
export interface ContentStore {
  counts(): Promise<{ kind: string; total: number; published: number }[]>;
  list(kind: ContentKind): Promise<ContentRow[]>;
  get(kind: ContentKind, id: string): Promise<ContentRecord | null>;
  history(kind: ContentKind, id: string): Promise<ContentRevision[]>;
  /** Fails with ContentConflict when someone saved since `expectedVersion`. */
  save(input: {
    kind: ContentKind;
    id: string;
    data: unknown;
    published: boolean;
    editor: string;
    expectedVersion: number | null;
  }): Promise<number>;
  /** Adds items that aren't in the database yet, published. Returns how many were added. */
  importItems(
    items: { kind: ContentKind; id: string; data: unknown }[],
    editor: string,
  ): Promise<number>;
}

export class ContentConflict extends Error {
  constructor() {
    super("content_conflict");
  }
}

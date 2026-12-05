import { contentLabel, type ContentKind } from "@surrender/shared/content";
import { ContentConflict, type ContentRecord, type ContentStore } from "./types";

/** Content in memory, with the database's rules, for local development and tests. */
export class MemoryContentStore implements ContentStore {
  items = new Map<string, ContentRecord & { kind: ContentKind; id: string }>();
  revisions = new Map<string, ContentRecord[]>();

  private key = (kind: string, id: string) => `${kind}/${id}`;

  async counts() {
    const out = new Map<string, { kind: string; total: number; published: number }>();
    for (const item of this.items.values()) {
      const c = out.get(item.kind) ?? { kind: item.kind, total: 0, published: 0 };
      c.total++;
      if (item.published) c.published++;
      out.set(item.kind, c);
    }
    return [...out.values()];
  }

  async list(kind: ContentKind) {
    return [...this.items.values()]
      .filter((i) => i.kind === kind)
      .sort((a, b) => a.id.localeCompare(b.id))
      .map((i) => ({
        id: i.id,
        label: contentLabel(i.data),
        published: i.published,
        version: i.version,
        updated_at: i.updated_at,
        updated_by: i.updated_by,
      }));
  }

  async get(kind: ContentKind, id: string) {
    const item = this.items.get(this.key(kind, id));
    if (!item) return null;
    const { kind: _k, id: _i, ...record } = item;
    return record;
  }

  async history(kind: ContentKind, id: string) {
    return [...(this.revisions.get(this.key(kind, id)) ?? [])].reverse();
  }

  async save(input: Parameters<ContentStore["save"]>[0]) {
    if (!/^[a-z0-9][a-z0-9-]{1,79}$/.test(input.id)) throw new Error("invalid id");
    const key = this.key(input.kind, input.id);
    const current = this.items.get(key);
    if ((current?.version ?? null) !== input.expectedVersion) throw new ContentConflict();
    if (current) {
      const unchanged =
        JSON.stringify(current.data) === JSON.stringify(input.data) &&
        current.published === input.published;
      if (unchanged) return current.version;
      const { kind: _k, id: _i, ...old } = current;
      this.revisions.set(key, [...(this.revisions.get(key) ?? []), old]);
    }
    const version = (current?.version ?? 0) + 1;
    this.items.set(key, {
      kind: input.kind,
      id: input.id,
      data: input.data,
      published: input.published,
      version,
      updated_at: new Date().toISOString(),
      updated_by: input.editor,
    });
    return version;
  }

  async importItems(items: Parameters<ContentStore["importItems"]>[0], editor: string) {
    let added = 0;
    for (const item of items) {
      if (this.items.has(this.key(item.kind, item.id))) continue;
      await this.save({ ...item, published: true, editor, expectedVersion: null });
      added++;
    }
    return added;
  }
}

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { ContentConflict, type ContentStore } from "./types";

const IMPORT_BATCH = 200;

/** Content on Supabase, through the service-role-only core.content_* functions. */
export class SupabaseContentStore implements ContentStore {
  private readonly db: ReturnType<SupabaseClient["schema"]>;

  constructor(url: string, serviceRoleKey: string) {
    this.db = createClient(url, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    }).schema("core");
  }

  private async call<T>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
    const { data, error } = await this.db.rpc(fn, args);
    if (error) {
      if (error.message.includes("content_conflict")) throw new ContentConflict();
      throw error;
    }
    return data as T;
  }

  async counts() {
    const rows =
      await this.call<{ kind: string; total: number; published: number }[]>("content_counts");
    return rows.map((r) => ({
      kind: r.kind,
      total: Number(r.total),
      published: Number(r.published),
    }));
  }

  async list(kind: Parameters<ContentStore["list"]>[0]) {
    return this.call<Awaited<ReturnType<ContentStore["list"]>>>("content_list", {
      list_kind: kind,
    });
  }

  async get(kind: Parameters<ContentStore["get"]>[0], id: string) {
    const rows = await this.call<Awaited<ReturnType<ContentStore["history"]>>>("content_get", {
      item_kind: kind,
      item_id: id,
    });
    return rows[0] ?? null;
  }

  async history(kind: Parameters<ContentStore["history"]>[0], id: string) {
    return this.call<Awaited<ReturnType<ContentStore["history"]>>>("content_history", {
      item_kind: kind,
      item_id: id,
    });
  }

  async save(input: Parameters<ContentStore["save"]>[0]) {
    return this.call<number>("content_save", {
      item_kind: input.kind,
      item_id: input.id,
      item_data: input.data,
      item_published: input.published,
      editor: input.editor,
      expected_version: input.expectedVersion,
    });
  }

  async importItems(items: Parameters<ContentStore["importItems"]>[0], editor: string) {
    let added = 0;
    for (let i = 0; i < items.length; i += IMPORT_BATCH)
      added += await this.call<number>("content_import", {
        items: items.slice(i, i + IMPORT_BATCH),
        editor,
      });
    return added;
  }
}

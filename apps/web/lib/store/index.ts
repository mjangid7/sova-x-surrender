import "server-only";
import { config } from "../config";
import { MemoryStore } from "./memory";
import { SupabaseStore } from "./supabase";
import type { SiteStore } from "./types";

export type * from "./types";

const globalStore = globalThis as unknown as { __sovaStore?: SiteStore };

export function store(): SiteStore {
  if (!globalStore.__sovaStore) {
    const { supabase } = config();
    globalStore.__sovaStore = supabase
      ? new SupabaseStore(supabase.url, supabase.serviceRoleKey)
      : new MemoryStore();
  }
  return globalStore.__sovaStore;
}

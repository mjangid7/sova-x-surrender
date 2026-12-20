import "server-only";
import { config } from "../config";
import { MemoryContentStore } from "./memory";
import { SupabaseContentStore } from "./supabase";
import type { ContentStore } from "./types";

export * from "./types";

const holder = globalThis as unknown as { __sovaContent?: ContentStore };

export function contentStore(): ContentStore {
  if (!holder.__sovaContent) {
    const { supabase } = config();
    holder.__sovaContent = supabase
      ? new SupabaseContentStore(supabase.url, supabase.serviceRoleKey)
      : new MemoryContentStore();
  }
  return holder.__sovaContent;
}

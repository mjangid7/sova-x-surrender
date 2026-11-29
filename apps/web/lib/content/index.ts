import "server-only";
import { config } from "../config";
import { MemoryContentStore } from "./memory";
import { SupabaseContentStore } from "./supabase";
import type { ContentStore } from "./types";

export * from "./types";

const holder = globalThis as unknown as { __surrenderContent?: ContentStore };

export function contentStore(): ContentStore {
  if (!holder.__surrenderContent) {
    const { supabase } = config();
    holder.__surrenderContent = supabase
      ? new SupabaseContentStore(supabase.url, supabase.serviceRoleKey)
      : new MemoryContentStore();
  }
  return holder.__surrenderContent;
}

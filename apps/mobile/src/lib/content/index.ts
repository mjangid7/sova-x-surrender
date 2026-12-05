import { File, Paths } from "expo-file-system";
import { Platform } from "react-native";
import { supabase } from "../auth";
import { applySaved, syncContent, type ContentPage, type ContentSyncDeps } from "./sync";

export { CHECK_EVERY_MS } from "./sync";

const NAME = "content.json";

function load(): Promise<string | null> {
  if (Platform.OS === "web") {
    try {
      return Promise.resolve(globalThis.localStorage?.getItem(NAME) ?? null);
    } catch {
      return Promise.resolve(null);
    }
  }
  const file = new File(Paths.document, NAME);
  return file.exists ? file.text() : Promise.resolve(null);
}

async function save(text: string): Promise<void> {
  if (Platform.OS === "web") {
    try {
      globalThis.localStorage?.setItem(NAME, text);
    } catch {
      // Browser storage full or blocked: the next start downloads again.
    }
    return;
  }
  new File(Paths.document, NAME).write(text);
}

async function fetchPage(after: number): Promise<ContentPage[]> {
  if (!supabase) return [];
  const { data, error } = await supabase.schema("core").rpc("content_changes", { after });
  if (error) throw error;
  return (data ?? []) as ContentPage[];
}

const deps: ContentSyncDeps = { fetchPage, load, save, now: Date.now };

/**
 * Applies saved content, then checks for changes in the background. Development builds
 * without Supabase use the shipped copy only.
 */
export async function startContent(): Promise<void> {
  const cache = await applySaved(deps).catch(() => null);
  if (!cache || !supabase) return;
  await syncContent(deps, cache).catch(() => undefined);
}

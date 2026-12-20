"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { bundledContent, checkContent, isContentKind } from "@surrender/shared/content";
import { ContentConflict, contentStore } from "@/lib/content";
import { isFounder } from "@/lib/dashboard";

const EDITOR = "founder";

export interface SaveState {
  errors: string[];
  saved?: number;
}

/** Saves one item from the editor, after checking it against its schema. */
export async function saveItem(_previous: SaveState, form: FormData): Promise<SaveState> {
  if (!(await isFounder())) return { errors: ["Your sign-in has ended. Sign in again."] };
  const kind = String(form.get("kind") ?? "");
  const id = String(form.get("id") ?? "").trim();
  const expected = String(form.get("version") ?? "");
  if (!isContentKind(kind)) return { errors: ["Unknown kind of content."] };
  let data: unknown;
  try {
    data = JSON.parse(String(form.get("data") ?? ""));
  } catch (error) {
    return { errors: [`The text isn't valid JSON: ${(error as Error).message}`] };
  }
  const checked = checkContent(kind, id, data);
  if (!checked.ok) return { errors: checked.errors };
  try {
    const version = await contentStore().save({
      kind,
      id,
      data: checked.data,
      published: form.get("published") === "on",
      editor: EDITOR,
      expectedVersion: expected ? Number(expected) : null,
    });
    revalidatePath(`/admin/${kind}`);
    if (!expected) redirect(`/admin/${kind}/${id}`);
    return { errors: [], saved: version };
  } catch (error) {
    if (error instanceof ContentConflict)
      return {
        errors: [
          expected
            ? "Someone saved this item after you opened it. Reload to see their version, then make your change again."
            : "An item with this id already exists.",
        ],
      };
    throw error;
  }
}

/** Adds the app's shipped content that isn't in the database yet. Never overwrites an edit. */
export async function importBundled(): Promise<void> {
  if (!(await isFounder())) redirect("/admin");
  const added = await contentStore().importItems(bundledContent(), EDITOR);
  revalidatePath("/admin");
  redirect(`/admin?imported=${added}`);
}

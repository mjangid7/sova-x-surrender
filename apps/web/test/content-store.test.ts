import { describe, expect, it } from "vitest";
import { bundledContent, checkContent } from "@surrender/shared/content";
import { MemoryContentStore } from "../lib/content/memory";
import { ContentConflict } from "../lib/content/types";

describe("content store", () => {
  const items = bundledContent();

  it("imports the app's content once, published, and never overwrites an edit", async () => {
    const store = new MemoryContentStore();
    expect(await store.importItems(items, "founder")).toBe(items.length);
    const first = items[0];
    if (!first) throw new Error("no content");
    const edited = { ...(first.data as object), title: "Edited" };
    await store.save({
      ...first,
      data: edited,
      published: true,
      editor: "founder",
      expectedVersion: 1,
    });
    expect(await store.importItems(items, "founder")).toBe(0);
    expect((await store.get(first.kind, first.id))?.data).toEqual(edited);
    const counts = await store.counts();
    expect(counts.reduce((n, c) => n + c.published, 0)).toBe(items.length);
  });

  it("refuses a save over someone else's, and keeps earlier versions", async () => {
    const store = new MemoryContentStore();
    const lesson = items.find((i) => i.kind === "growth");
    if (!lesson) throw new Error("no lesson");
    await store.importItems([lesson], "founder");
    await store.save({ ...lesson, published: false, editor: "a", expectedVersion: 1 });
    await expect(
      store.save({ ...lesson, published: true, editor: "b", expectedVersion: 1 }),
    ).rejects.toBeInstanceOf(ContentConflict);
    const history = await store.history(lesson.kind, lesson.id);
    expect(history.map((h) => h.version)).toEqual([1]);
    expect((await store.list("growth"))[0]).toMatchObject({
      id: lesson.id,
      published: false,
      version: 2,
    });
  });

  it("checks an edit before it is saved", () => {
    const story = items.find((i) => i.kind === "story");
    if (!story) throw new Error("no story");
    expect(checkContent("story", story.id, { ...(story.data as object), frames: [] }).ok).toBe(
      false,
    );
  });
});

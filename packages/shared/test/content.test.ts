import { describe, expect, it } from "vitest";
import {
  applyContent,
  bundledContent,
  checkContent,
  contentKinds,
  growthLesson,
  growthLessons,
} from "../src/content";
import { engine, engineStory } from "../src/engine";

describe("content", () => {
  const items = bundledContent();

  it("ships every kind, and every shipped item passes its schema", () => {
    expect(new Set(items.map((i) => i.kind))).toEqual(new Set(contentKinds));
    const failing = items.filter((i) => !checkContent(i.kind, i.id, i.data).ok);
    expect(failing.map((i) => `${i.kind}/${i.id}`)).toEqual([]);
  });

  it("has unique ids within each kind, in the database's id format", () => {
    const keys = items.map((i) => `${i.kind}/${i.id}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const i of items) expect(i.id).toMatch(/^[a-z0-9][a-z0-9-]{1,79}$/);
  });

  it("refuses an item saved under another id, and explains what is wrong", () => {
    const story = items.find((i) => i.kind === "story");
    if (!story) throw new Error("no story");
    expect(checkContent("story", "other-id", story.data)).toMatchObject({ ok: false });
    const broken = checkContent("story", story.id, { ...(story.data as object), title: "" });
    expect(broken.ok).toBe(false);
    if (!broken.ok) expect(broken.errors.join(" ")).toContain("title");
  });

  it("applies an edit, an addition and a removal, and skips a broken item", () => {
    const story = items.find((i) => i.kind === "story");
    const lesson = growthLessons[0];
    if (!story || !lesson) throw new Error("no content");
    const before = engine.stories.length;
    const edited = { ...(story.data as object), title: "A better title" };
    const added = { ...lesson, id: "test-new-lesson" };
    const applied = applyContent([
      { kind: "story", id: story.id, data: edited },
      { kind: "growth", id: "test-new-lesson", data: added },
      { kind: "growth", id: lesson.id, data: null },
      { kind: "story", id: "test-broken", data: { id: "test-broken" } },
      { kind: "unknown", id: "x", data: {} },
    ]);
    expect(applied).toBe(3);
    expect(engineStory(story.id)?.title).toBe("A better title");
    expect(engine.stories.length).toBe(before);
    expect(growthLesson("test-new-lesson")?.title).toBe(lesson.title);
    expect(growthLesson(lesson.id)).toBeUndefined();
  });
});

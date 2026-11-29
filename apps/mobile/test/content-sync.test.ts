import { describe, expect, it } from "vitest";
import { growthLesson, growthLessons } from "@surrender/shared/content";
import {
  applySaved,
  CHECK_EVERY_MS,
  syncContent,
  type ContentPage,
  type ContentSyncDeps,
} from "../src/lib/content/sync";

function setup(pages: ContentPage[][]) {
  let saved: string | null = null;
  const asked: number[] = [];
  let clock = 1_000_000_000;
  const deps: ContentSyncDeps = {
    async fetchPage(after) {
      asked.push(after);
      return pages.shift() ?? [];
    },
    load: async () => saved,
    save: async (text) => {
      saved = text;
    },
    now: () => clock,
  };
  return {
    deps,
    asked,
    tick: (ms: number) => (clock += ms),
    saved: () => saved,
  };
}

const lesson = () => {
  const first = growthLessons[0];
  if (!first) throw new Error("no lessons");
  return first;
};

describe("content sync", () => {
  it("downloads changes, applies them, and keeps them for the next start", async () => {
    const base = lesson();
    const edited = { ...base, title: "Edited on the admin page" };
    const s = setup([[{ kind: "growth", id: base.id, data: edited, rev: 7 }]]);
    const cache = await applySaved(s.deps);
    expect(await syncContent(s.deps, cache)).toBe(1);
    expect(growthLesson(base.id)?.title).toBe("Edited on the admin page");
    expect(s.asked).toEqual([0]);
    expect(JSON.parse(s.saved() ?? "{}")).toMatchObject({ rev: 7 });
  });

  it("asks again only after six hours, and only for what came after", async () => {
    const s = setup([[{ kind: "growth", id: "x-unknown", data: null, rev: 3 }], []]);
    const cache = await applySaved(s.deps);
    await syncContent(s.deps, cache);
    s.tick(CHECK_EVERY_MS - 1);
    expect(await syncContent(s.deps, cache)).toBe(0);
    expect(s.asked).toEqual([0]);
    s.tick(1);
    await syncContent(s.deps, cache);
    expect(s.asked).toEqual([0, 3]);
  });

  it("pages through a large first download", async () => {
    const full = Array.from({ length: 1000 }, (_, i) => ({
      kind: "growth",
      id: `x-${i}`,
      data: null,
      rev: i + 1,
    }));
    const s = setup([full, [{ kind: "growth", id: "x-last", data: null, rev: 1001 }]]);
    await syncContent(s.deps, await applySaved(s.deps));
    expect(s.asked).toEqual([0, 1000]);
  });

  it("keeps the saved copy when the download fails, and survives a damaged file", async () => {
    const s = setup([]);
    s.deps.fetchPage = async () => {
      throw new Error("offline");
    };
    await s.deps.save("not json");
    const cache = await applySaved(s.deps);
    expect(cache.rev).toBe(0);
    await expect(syncContent(s.deps, cache)).rejects.toThrow("offline");
    expect(s.saved()).toBe("not json");
  });
});

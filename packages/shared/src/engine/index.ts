import type { Guide, Pack, Question, Source, Stage, Story, YearProfile } from "./schema";
import { MAX_AGE, MIN_AGE } from "./schema";
import core from "./data/sources-core.json";
import years from "./data/years.json";
import a18e from "./data/a18-early.json";
import a18l from "./data/a18-late.json";
import a22e from "./data/a22-early.json";
import a22l from "./data/a22-late.json";
import a26e from "./data/a26-early.json";
import a26l from "./data/a26-late.json";
import a30e from "./data/a30-early.json";
import a30l from "./data/a30-late.json";
import a35e from "./data/a35-early.json";
import a35l from "./data/a35-late.json";
import situationPack from "./data/situations.json";

export * from "./schema";
export * from "./select";

/**
 * Every data file, as written. The files are checked against the schema by
 * scripts/check-engine.ts and the engine test, so the app reads them without parsing.
 */
const files = [
  core,
  years,
  a18e,
  a18l,
  a22e,
  a22l,
  a26e,
  a26l,
  a30e,
  a30l,
  a35e,
  a35l,
  situationPack,
].map((f) => f as unknown as Partial<Pack>);

function gather<K extends keyof Pack>(key: K): Pack[K] {
  return files.flatMap((f) => (f[key] ?? []) as Pack[K][number][]) as Pack[K];
}

export const engine = {
  questions: gather("questions") as Question[],
  stories: gather("stories") as Story[],
  guides: gather("guides") as Guide[],
  years: (gather("years") as YearProfile[]).sort((a, b) => a.age - b.age),
  sources: [...new Map((gather("sources") as Source[]).map((s) => [s.id, s])).values()],
};

/** The engine as the app shipped it, before any downloaded changes. */
export function bundledPack(): Pack {
  return {
    questions: gather("questions"),
    stories: gather("stories"),
    guides: gather("guides"),
    sources: [...new Map(gather("sources").map((s) => [s.id, s])).values()],
    years: gather("years"),
  };
}

let sourceById = new Map<string, Source>();
let storyById = new Map<string, Story>();
let guideById = new Map<string, Guide>();
let questionById = new Map<string, Question>();

/** Rebuilds the lookups after the engine's lists change (see applyContent). */
export function reindexEngine() {
  engine.years.sort((a, b) => a.age - b.age);
  sourceById = new Map(engine.sources.map((s) => [s.id, s]));
  storyById = new Map(engine.stories.map((s) => [s.id, s]));
  guideById = new Map(engine.guides.map((g) => [g.id, g]));
  questionById = new Map(engine.questions.map((q) => [q.id, q]));
}
reindexEngine();

export const engineSource = (id: string): Source | undefined => sourceById.get(id);
export const engineStory = (id: string): Story | undefined => storyById.get(id);
export const engineGuide = (id: string): Guide | undefined => guideById.get(id);
export const engineQuestion = (id: string): Question | undefined => questionById.get(id);

export function yearProfileFor(age: number): YearProfile | undefined {
  const a = Math.min(MAX_AGE, Math.max(MIN_AGE, Math.round(age)));
  return engine.years.find((y) => y.age === a);
}

/** "Gottman and Silver, The Seven Principles… (1999)" for a list of source ids. */
export function citeSources(ids: readonly string[]): string[] {
  return ids
    .map((id) => sourceById.get(id))
    .filter((s): s is Source => !!s)
    .map((s) => `${s.author}, ${s.title}${s.year > 0 ? ` (${s.year})` : ""}`);
}

export type { Stage };

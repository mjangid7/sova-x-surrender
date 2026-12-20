import { clampAge, engine, type Situation, type Stage, type Topic } from "@surrender/shared/engine";

/**
 * The knowledge graph: every question, story, guide, lesson, need and source the coach can
 * draw on, linked by topic, need, situation and citation. It is small (a few thousand
 * nodes), lives in memory, and is searched with keyword scoring plus graph hops, so there
 * is no vector database and no embedding cost. Embeddings can be added later as one more
 * scorer if keyword recall ever falls short.
 */

export type DocKind = "question" | "story" | "guide" | "lesson" | "need" | "source";
export type Audience = "men" | "women" | "everyone";

export interface Doc {
  id: string;
  kind: DocKind;
  title: string;
  /** The text searched and quoted to the model (kept short). */
  text: string;
  topics: Topic[];
  stages?: Stage[] | undefined;
  ages?: [number, number] | undefined;
  situations?: Situation[] | undefined;
  withKids?: boolean | undefined;
  audience?: Audience | undefined;
  /** Ids of linked docs: sources cited, lessons a need points to… */
  links: string[];
  /** For needs: the words and phrases that signal it (English and Hinglish). */
  terms?: string[] | undefined;
}

/** Lessons and needs live in @surrender/shared; the backend passes them in. */
export interface LessonInput {
  id: string;
  for: Audience;
  stages: Stage[];
  ages: [number, number];
  topic: Topic;
  title: string;
  hook: string;
  insight: string;
  tryThis: string;
  situations?: Situation[] | undefined;
  withKids?: true | undefined;
}

export interface NeedInput {
  id: string;
  plain: string;
  topics: Topic[];
  lessons: string[];
  words: string[];
}

export interface Member {
  gender: "man" | "woman" | null;
  age: number;
  stage: Stage;
  situation?: Situation | undefined;
  kids?: boolean | undefined;
  /** Needs the app read from check-ins and answers, strongest first. */
  needs?: string[] | undefined;
}

const STOP = new Set(
  "a an and are as at be but by do for from has have how i if in is it its me my of on or our so that the their them they this to was we what when where who why will with you your can not just about into than then".split(
    " ",
  ),
);

export function tokens(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOP.has(w))
    .map((w) => (w.length > 4 && w.endsWith("s") ? w.slice(0, -1) : w));
}

export class Knowledge {
  readonly docs = new Map<string, Doc>();
  private index = new Map<string, Map<string, number>>();
  private lengths = new Map<string, number>();
  private avgLength = 1;
  /** Reverse links: who points at a doc. */
  private back = new Map<string, Set<string>>();

  constructor(docs: Doc[]) {
    for (const d of docs) this.docs.set(d.id, d);
    let total = 0;
    for (const d of docs) {
      const words = tokens(`${d.title} ${d.title} ${d.text}`);
      this.lengths.set(d.id, words.length);
      total += words.length;
      for (const w of words) {
        const posting = this.index.get(w) ?? new Map<string, number>();
        posting.set(d.id, (posting.get(d.id) ?? 0) + 1);
        this.index.set(w, posting);
      }
      for (const l of d.links) {
        const set = this.back.get(l) ?? new Set<string>();
        set.add(d.id);
        this.back.set(l, set);
      }
    }
    this.avgLength = docs.length ? total / docs.length : 1;
  }

  get size() {
    return this.docs.size;
  }

  /** Whether a doc is written for this member: age, stage, situation, children, gender. */
  fits(d: Doc, m: Member): boolean {
    const age = clampAge(m.age);
    if (d.ages && (age < d.ages[0] || age > d.ages[1])) return false;
    if (d.stages && !d.stages.includes(m.stage)) return false;
    if (d.situations && !(m.situation && d.situations.includes(m.situation))) return false;
    if (d.withKids && !m.kids) return false;
    if (d.audience && d.audience !== "everyone") {
      const own = m.gender === "man" ? "men" : m.gender === "woman" ? "women" : null;
      if (d.audience !== own) return false;
    }
    return true;
  }

  /** Needs a message signals, by the words linked to each need node. */
  detectNeeds(text: string): string[] {
    const t = ` ${text.toLowerCase()} `;
    return [...this.docs.values()]
      .filter(
        (d) =>
          d.kind === "need" && d.id !== "need:crisis" && (d.terms ?? []).some((w) => t.includes(w)),
      )
      .map((d) => d.id.slice(5));
  }

  /** Topics the member's needs point to, through the graph. */
  needTopics(m: Member): Topic[] {
    const out = new Set<Topic>();
    for (const n of m.needs ?? [])
      for (const t of this.docs.get(`need:${n}`)?.topics ?? []) out.add(t);
    return [...out];
  }

  /**
   * Best docs for a query and member: BM25 keyword score, plus boosts for the member's
   * situation and the topics their needs point to, plus one hop to lessons a need links.
   */
  search(
    query: string,
    m: Member,
    opts: { kinds?: DocKind[]; limit?: number; topic?: Topic | undefined } = {},
  ): Doc[] {
    const { kinds = ["question", "story", "guide", "lesson"], limit = 6, topic } = opts;
    const scores = new Map<string, number>();
    const n = this.docs.size;
    for (const w of new Set(tokens(query))) {
      const posting = this.index.get(w);
      if (!posting) continue;
      const idf = Math.log(1 + (n - posting.size + 0.5) / (posting.size + 0.5));
      for (const [id, tf] of posting) {
        const len = this.lengths.get(id) ?? 1;
        const s = (idf * tf * 2.2) / (tf + 1.2 * (0.25 + 0.75 * (len / this.avgLength)));
        scores.set(id, (scores.get(id) ?? 0) + s);
      }
    }
    const wanted = new Set(this.needTopics(m));
    if (topic) wanted.add(topic);
    // One hop: lessons the member's needs link to.
    const linked = new Set<string>();
    for (const need of m.needs ?? [])
      for (const l of this.docs.get(`need:${need}`)?.links ?? []) linked.add(l);

    return (
      [...this.docs.values()]
        // Safety items are offered only when safety is what the member is dealing with.
        .filter(
          (d) =>
            kinds.includes(d.kind) &&
            this.fits(d, m) &&
            (!d.topics.includes("safety") || (m.needs ?? []).includes("safety")),
        )
        .map((d) => {
          let s = scores.get(d.id) ?? 0;
          if (d.topics.some((t) => wanted.has(t))) s += 1.5;
          if (d.situations && m.situation && d.situations.includes(m.situation)) s += 1;
          if (linked.has(d.id)) s += 2;
          return { d, s };
        })
        .filter((x) => x.s > 0)
        .sort((a, b) => b.s - a.s)
        .slice(0, limit)
        .map((x) => x.d)
    );
  }

  get(id: string): Doc | undefined {
    return this.docs.get(id);
  }

  /** Docs linked from or to a doc, for "show me more like this". */
  neighbours(id: string): Doc[] {
    const d = this.docs.get(id);
    const ids = new Set([...(d?.links ?? []), ...(this.back.get(id) ?? [])]);
    return [...ids].map((x) => this.docs.get(x)).filter((x): x is Doc => !!x);
  }
}

/** Builds the graph from the content engine plus the lessons and needs passed in. */
export function buildKnowledge(
  extra: { lessons?: LessonInput[]; needs?: NeedInput[] } = {},
): Knowledge {
  const docs: Doc[] = [];
  const target = (i: {
    stages: Stage[];
    ages: [number, number];
    situations?: Situation[] | undefined;
    withKids?: true | undefined;
  }) => ({ stages: i.stages, ages: i.ages, situations: i.situations, withKids: i.withKids });

  for (const s of engine.sources)
    docs.push({
      id: `src:${s.id}`,
      kind: "source",
      title: s.title,
      text: `${s.author}. ${s.note}`,
      topics: [],
      links: [],
    });
  for (const q of engine.questions)
    docs.push({
      id: q.id,
      kind: "question",
      title: q.text,
      text: q.why,
      topics: [q.topic],
      ...target(q),
      links: q.sourceIds.map((x) => `src:${x}`),
    });
  for (const g of engine.guides)
    docs.push({
      id: g.id,
      kind: "guide",
      title: g.ask,
      text: `${g.short} ${g.steps.join(" ")} ${g.why}`,
      topics: [g.topic],
      ...target(g),
      links: g.sourceIds.map((x) => `src:${x}`),
    });
  for (const s of engine.stories)
    docs.push({
      id: s.id,
      kind: "story",
      title: s.title,
      text: `${s.hook} ${s.lesson.title}. ${s.lesson.insight} ${s.lesson.tryThis}`,
      topics: [s.topic],
      ...target(s),
      links: s.sourceIds.map((x) => `src:${x}`),
    });
  for (const l of extra.lessons ?? [])
    docs.push({
      id: l.id,
      kind: "lesson",
      title: l.title,
      text: `${l.hook} ${l.insight} ${l.tryThis}`,
      topics: [l.topic],
      ...target(l),
      audience: l.for,
      links: [],
    });
  for (const n of extra.needs ?? [])
    docs.push({
      id: `need:${n.id}`,
      kind: "need",
      title: n.plain,
      text: n.words.join(" "),
      topics: n.topics,
      links: n.lessons,
      terms: n.words,
    });
  return new Knowledge(docs);
}

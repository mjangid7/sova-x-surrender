import { hash, type Situation } from "@surrender/shared/engine";
import type { KeyValueStore } from "@/lib/storage";
import { checkupFor, results, toWork } from "./checkups";
import { needInfo, read, type NeedId } from "./insight";
import { kindInfo, pathInfo, untangle, type Kind } from "./untangle";

/**
 * The AI answer cache and dataset.
 *
 * Many people give the same answers to the same questions: the same check-up scores, the
 * same mood with the same "what's behind it" tags, the same love-profile result. Writing a
 * fresh AI response for each is slow and costly, and the response would be nearly the same.
 * So every AI response to *structured* answers is stored under a fingerprint of those
 * answers, and the next person with the same answers (or nearly the same) gets it at once.
 *
 *   ask (kind + context + answers)
 *     → exact fingerprint in the cache?        → serve it            ("cache")
 *     → a close one (same context, ≥ 75% of
 *       the same answers)?                     → serve it            ("similar")
 *     → otherwise ask the model, store it      → serve it            ("generated")
 *
 * Privacy: fingerprints and cached responses never contain free text, names or ids. Free
 * text is only turned into needs (stress, loneliness…) first, and the needs are what get
 * fingerprinted. Anything personal is added on the device, around the cached core.
 *
 * The dataset: common answer patterns are written ahead of time (by the model, reviewed by
 * a counsellor before launch) and loaded as "dataset" entries, so even the first person
 * gets an instant answer. Every served response is logged with its source and hit count,
 * which is the data for re-analysing and improving responses later.
 *
 * On the device today the "model" is the rules below. On the server the same `Responder`
 * contract sits in front of the Claude API with a shared Postgres cache.
 */

export type AskKind = "checkin" | "checkup" | "profile" | "untangle";

export interface Ask {
  kind: AskKind;
  /** Must match exactly for a cached answer to fit (situation, mood band, age band…). */
  context: Record<string, string>;
  /** Answer features, compared for similarity ("work", "q:sep-safe=0"…). */
  answers: string[];
}

export interface AiAnswer {
  text: string;
  source: "cache" | "similar" | "dataset" | "generated";
  key: string;
  /** 1 for exact matches. */
  similarity: number;
}

export interface CacheEntry {
  key: string;
  kind: AskKind;
  context: Record<string, string>;
  answers: string[];
  text: string;
  /** Which model wrote it, so entries can be refreshed when the model changes. */
  model: string;
  origin: "dataset" | "generated";
  hits: number;
  createdAt: string;
  lastUsedAt: string;
}

export interface CacheStats {
  entries: number;
  served: number;
  exact: number;
  similar: number;
  generated: number;
}

export const MODEL = "rules-1";
export const SIMILAR_AT = 0.75;
/** Stored entries beyond the dataset (which is rebuilt on load, so it is never saved). */
const MAX_SAVED = 150;
const KEY = "surrender.ai-cache.v1";

/** A stable fingerprint: the same answers in any order give the same key. */
export function fingerprint(ask: Ask): string {
  const ctx = Object.keys(ask.context)
    .sort()
    .map((k) => `${k}=${ask.context[k]}`)
    .join("&");
  const answers = [...new Set(ask.answers)].sort().join("|");
  return `${ask.kind}:${hash(`${ctx}#${answers}`).toString(36)}`;
}

/**
 * How alike two sets of answers are, 0 to 1. Answers to the same question ("q:x=1" and
 * "q:x=2") count as one question answered differently, so one different answer out of six
 * is 5/6 alike; plain tags are compared as shared tags over all tags.
 */
export function similarity(a: readonly string[], b: readonly string[]): number {
  const split = (list: readonly string[]) => {
    const keyed = new Map<string, string>();
    const plain = new Set<string>();
    for (const x of list) {
      const at = x.indexOf("=");
      if (at > 0) keyed.set(x.slice(0, at), x.slice(at + 1));
      else plain.add(x);
    }
    return { keyed, plain };
  };
  const A = split(a);
  const B = split(b);
  let same = 0;
  let total = 0;
  for (const k of new Set([...A.keyed.keys(), ...B.keyed.keys()])) {
    total++;
    if (A.keyed.get(k) === B.keyed.get(k)) same++;
  }
  for (const x of new Set([...A.plain, ...B.plain])) {
    total++;
    if (A.plain.has(x) && B.plain.has(x)) same++;
  }
  return total ? same / total : 1;
}

const sameContext = (a: Record<string, string>, b: Record<string, string>) =>
  Object.keys(a).length === Object.keys(b).length &&
  Object.entries(a).every(([k, v]) => b[k] === v);

// ---------- Asks, built from what the member did ----------

export const checkinTags = [
  "Work",
  "Family",
  "Partner",
  "Friends",
  "Money",
  "Health",
  "Sleep",
  "Nothing big",
] as const;

const moodBand = (mood: number) => (mood <= 2 ? "low" : mood === 3 ? "mid" : "good");

/** A check-in: mood band, the tags picked, and needs read from the note (never the note). */
export function checkinAsk(mood: number, note: string | null, day: string): Ask {
  const text = note ?? "";
  const first = text.split(". ")[0] ?? "";
  const tags = first
    .split(", ")
    .filter((t) => (checkinTags as readonly string[]).includes(t))
    .map((t) => `tag:${t.toLowerCase()}`);
  const needs = read([{ day, source: "checkin", mood, text }], day)
    .needs.filter((n) => n.id !== "lowMood")
    .slice(0, 2)
    .map((n) => `need:${n.id}`);
  return { kind: "checkin", context: { mood: moodBand(mood) }, answers: [...tags, ...needs] };
}

/** A check-up: the situation, and each question's score. */
export function checkupAsk(situation: Situation, answers: Record<string, number>): Ask {
  return {
    kind: "checkup",
    context: { situation },
    answers: Object.entries(answers).map(([q, s]) => `q:${q}=${s}`),
  };
}

/** A love profile: the four leanings it found. */
export function profileAsk(lean: {
  attachment: string;
  language: string;
  conflict: string;
  money: string;
}): Ask {
  return {
    kind: "profile",
    context: {},
    answers: Object.entries(lean).map(([k, v]) => `${k}:${v}`),
  };
}

// ---------- The model (rules today, Claude on the server) ----------

const tagLine: Record<string, string> = {
  "tag:work": "Work sounds like it's taking a lot out of you.",
  "tag:family": "Family can lift us and weigh on us, sometimes on the same day.",
  "tag:partner": "Things with your partner are on your mind.",
  "tag:friends": "Friends matter, and it shows.",
  "tag:money": "Money worries sit heavy.",
  "tag:health": "Your body is asking for attention.",
  "tag:sleep": "Poor sleep makes everything harder.",
  "tag:nothing big": "Sometimes there's no big reason, and that's okay.",
};

function writeCheckin(ask: Ask): string {
  const band = ask.context.mood;
  const need = ask.answers.find((a) => a.startsWith("need:"))?.slice(5) as NeedId | undefined;
  const tag = ask.answers.find((a) => a.startsWith("tag:"));
  const open =
    band === "good"
      ? "Good to hear. Notice what helped today, so you can do more of it."
      : band === "mid"
        ? "An okay day is still a day you showed up for."
        : "Thank you for being honest about a hard day.";
  const middle = tag ? tagLine[tag] : need ? needInfo[need].opener : "";
  const ask2 =
    need && needInfo[need].followUps.find((f) => !f.includes("{thing}"))
      ? needInfo[need].followUps.find((f) => !f.includes("{thing}"))
      : band === "good"
        ? "What's one thing that made today good?"
        : "What would make tomorrow a little easier?";
  return [open, middle, ask2].filter(Boolean).join(" ");
}

function writeCheckup(ask: Ask): string {
  const situation = ask.context.situation as Situation;
  const scores = Object.fromEntries(
    ask.answers.map((a) => {
      const [q, s] = a.slice(2).split("=");
      return [q, Number(s)];
    }),
  );
  const list = results(situation, scores);
  const work = toWork(list);
  const good = list.filter((r) => r.score === 2).map((r) => r.question.area.toLowerCase());
  const first = work[0];
  const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
  const strengths = good.length
    ? cap(
        `${good.slice(0, 2).join(" and ")} ${good.length === 1 ? "looks" : "look"} steady, and that's worth protecting.`,
      )
    : "This is a hard stretch, and taking stock is a brave first step.";
  if (!first) return `${strengths} Keep doing what you're doing, and check in again next month.`;
  const then = work[1] ? `, then ${work[1].question.area.toLowerCase()}` : "";
  return `${strengths} The place to start is ${first.question.area.toLowerCase()}${then}. One small step at a time is enough; the steps below show how.`;
}

const profileLines: Record<string, string> = {
  "attachment:secure":
    "You tend to trust that love will hold, which gives a relationship room to breathe.",
  "attachment:anxious":
    "When love feels uncertain you move closer and check; saying what you need early calms that.",
  "attachment:avoidant":
    "When things get intense you take space; telling your partner you'll come back makes space feel safe.",
  "language:acts": "You feel loved through help and follow-through.",
  "language:words": "Kind, specific words land deeply for you.",
  "language:time": "Undivided time is what fills you up.",
  "language:touch": "Closeness and touch are how love reaches you.",
  "language:gifts": "Thoughtful small gestures mean a lot to you.",
  "conflict:direct": "In a fight you like to talk it out now; a soft start helps it land.",
  "conflict:reflective": "You need time to think before you talk; naming a time to return helps.",
  "conflict:avoiding":
    "You'd rather keep the peace; small, early conversations stop things building up.",
  "money:security": "Money means safety to you.",
  "money:memories": "You'd rather spend on experiences together.",
  "money:family": "Supporting family matters in how you see money.",
  "money:freedom": "Money means freedom and choice to you.",
};

function writeProfile(ask: Ask): string {
  const order = ["attachment", "language", "conflict", "money"];
  return order
    .map((k) => ask.answers.find((a) => a.startsWith(`${k}:`)))
    .map((a) => (a ? profileLines[a] : undefined))
    .filter(Boolean)
    .join(" ");
}

/** "Untangle it": the kind of complicated, and the answers. */
export function untangleAsk(kind: Kind, answers: Record<string, number>): Ask {
  return {
    kind: "untangle",
    context: { kind },
    answers: Object.entries(answers).map(([q, s]) => `q:${q}=${s}`),
  };
}

function writeUntangle(ask: Ask): string {
  const kind = ask.context.kind as Kind;
  const scores = Object.fromEntries(
    ask.answers.map((a) => {
      const [q, s] = a.slice(2).split("=");
      return [q, Number(s)];
    }),
  );
  // The date doesn't change the words, so any fixed day will do.
  const r = untangle(kind, scores, "2026-01-01");
  const what = kindInfo[kind].label.toLowerCase();
  const good = r.strengths[0] ? `${r.strengths[0]} ` : "";
  const worry = r.warnings[0]
    ? `What weighs most: ${r.warnings[0].charAt(0).toLowerCase()}${r.warnings[0].slice(1)} `
    : "";
  return `When it's "${what}", clarity matters more than hope. ${good}${worry}${pathInfo[r.path].line} You decide; this just makes the picture clearer.`;
}

/** The rules model: deterministic writing that stands in for Claude on the device. */
export function generate(ask: Ask): string {
  if (ask.kind === "checkin") return writeCheckin(ask);
  if (ask.kind === "checkup") return writeCheckup(ask);
  if (ask.kind === "untangle") return writeUntangle(ask);
  return writeProfile(ask);
}

// ---------- The cache ----------

export interface Responder {
  respond(ask: Ask): Promise<AiAnswer>;
}

export class AnswerCache implements Responder {
  private entries = new Map<string, CacheEntry>();
  private loaded: Promise<void> | null = null;
  stats: CacheStats = { entries: 0, served: 0, exact: 0, similar: 0, generated: 0 };

  constructor(
    private store: KeyValueStore | null,
    private write: (ask: Ask) => string = generate,
    private now: () => string = () => new Date().toISOString(),
  ) {}

  private load(): Promise<void> {
    this.loaded ??= (async () => {
      const raw = this.store ? await this.store.getItem(KEY).catch(() => null) : null;
      if (raw) {
        try {
          const saved = JSON.parse(raw) as { entries: CacheEntry[]; stats: CacheStats };
          for (const e of saved.entries) if (e.model === MODEL) this.entries.set(e.key, e);
          this.stats = saved.stats;
        } catch {
          // A broken cache is just an empty one.
        }
      }
      for (const e of dataset())
        if (!this.entries.has(e.key))
          this.entries.set(e.key, { ...e, createdAt: this.now(), lastUsedAt: this.now() });
      this.stats.entries = this.entries.size;
    })();
    return this.loaded;
  }

  private persist() {
    if (!this.store) return;
    // Save what was written or used here, most recent first; the dataset rebuilds itself.
    const keep = [...this.entries.values()]
      .filter((e) => e.origin === "generated" || e.hits > 0)
      .sort((a, b) => b.lastUsedAt.localeCompare(a.lastUsedAt))
      .slice(0, MAX_SAVED);
    this.stats.entries = this.entries.size;
    void this.store
      .setItem(KEY, JSON.stringify({ entries: keep, stats: this.stats }))
      .catch(() => undefined);
  }

  /** The closest stored answer for the same kind and context, if close enough. */
  private nearest(ask: Ask): { entry: CacheEntry; score: number } | null {
    let best: { entry: CacheEntry; score: number } | null = null;
    for (const e of this.entries.values()) {
      if (e.kind !== ask.kind || !sameContext(e.context, ask.context)) continue;
      const score = similarity(e.answers, ask.answers);
      if (!best || score > best.score) best = { entry: e, score };
    }
    return best && best.score >= SIMILAR_AT ? best : null;
  }

  async respond(ask: Ask): Promise<AiAnswer> {
    await this.load();
    const key = fingerprint(ask);
    const at = this.now();
    this.stats.served++;
    const exact = this.entries.get(key);
    if (exact) {
      exact.hits++;
      exact.lastUsedAt = at;
      this.stats.exact++;
      this.persist();
      return {
        text: exact.text,
        source: exact.origin === "dataset" && exact.hits === 1 ? "dataset" : "cache",
        key,
        similarity: 1,
      };
    }
    const near = this.nearest(ask);
    if (near) {
      near.entry.hits++;
      near.entry.lastUsedAt = at;
      this.stats.similar++;
      this.persist();
      return {
        text: near.entry.text,
        source: "similar",
        key: near.entry.key,
        similarity: near.score,
      };
    }
    const text = this.write(ask);
    this.entries.set(key, {
      key,
      kind: ask.kind,
      context: ask.context,
      answers: [...new Set(ask.answers)].sort(),
      text,
      model: MODEL,
      origin: "generated",
      hits: 1,
      createdAt: at,
      lastUsedAt: at,
    });
    this.stats.generated++;
    this.persist();
    return { text, source: "generated", key, similarity: 1 };
  }

  /** Everything stored, most used first, for the cache viewer and re-analysis. */
  async list(): Promise<CacheEntry[]> {
    await this.load();
    return [...this.entries.values()].sort(
      (a, b) => b.hits - a.hits || b.lastUsedAt.localeCompare(a.lastUsedAt),
    );
  }

  async clear(): Promise<void> {
    await this.load();
    this.entries.clear();
    this.stats = { entries: 0, served: 0, exact: 0, similar: 0, generated: 0 };
    this.loaded = null;
    if (this.store) await this.store.removeItem(KEY).catch(() => undefined);
  }
}

// ---------- The dataset ----------

type Seed = Omit<CacheEntry, "createdAt" | "lastUsedAt">;

/**
 * Responses written ahead of time for the most common answer patterns: every check-up with
 * all answers fine, every check-up with one area needing care, and every mood band with
 * each check-in tag. On the server these are generated by the model in a batch job and
 * reviewed before they are served.
 */
export function dataset(): Seed[] {
  const out: Seed[] = [];
  const add = (ask: Ask) => {
    const key = fingerprint(ask);
    if (out.some((e) => e.key === key)) return;
    out.push({
      key,
      kind: ask.kind,
      context: ask.context,
      answers: [...new Set(ask.answers)].sort(),
      text: generate(ask),
      model: MODEL,
      origin: "dataset",
      hits: 0,
    });
  };
  const situations = [
    "single",
    "looking",
    "matchmaking",
    "dating",
    "relationship",
    "complicated",
    "engaged",
    "married",
    "separated",
    "divorced",
    "widowed",
  ] as const;
  for (const situation of situations) {
    const qs = checkupFor(situation);
    const fine = Object.fromEntries(qs.map((q) => [q.id, 2]));
    add(checkupAsk(situation, fine));
    for (const q of qs) add(checkupAsk(situation, { ...fine, [q.id]: 0 }));
  }
  for (const mood of ["low", "mid", "good"])
    for (const tag of checkinTags)
      add({ kind: "checkin", context: { mood }, answers: [`tag:${tag.toLowerCase()}`] });
  return out;
}

/** The one cache on this device. */
let shared: AnswerCache | null = null;
export function answerCache(store: KeyValueStore | null): AnswerCache {
  shared ??= new AnswerCache(store);
  return shared;
}

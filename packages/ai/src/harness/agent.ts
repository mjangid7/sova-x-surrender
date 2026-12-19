import { z } from "zod";
import {
  clampAge,
  engine,
  hash,
  story as storySchema,
  type Story,
  type Topic,
} from "@surrender/shared/engine";
import { fixedResponse } from "../fixed-responses";
import type { ChatMessage, LanguageModel, UsageRecord } from "../llm";
import type { Doc, Knowledge, Member } from "./knowledge";

/**
 * The coach's agent harness: small on purpose. Every task is at most two model calls,
 * with the knowledge graph doing the heavy lifting, and every step has a free fallback.
 *
 *   1. safety  : keyword check first; crisis words get a fixed, human-written reply
 *   2. cache   : structured asks (questions, stories) are answered from the cache
 *   3. budget  : a daily token cap per member; over it, the app's rules answer instead
 *   4. retrieve: the graph picks the 6 most relevant items for this member and message
 *   5. model   : one JSON call with those items; it may ask for one more search
 *   6. ground  : picks must be ids that were retrieved; stories must pass the schema
 *   7. check   : the model also flags safety concerns, which replace its reply
 *   8. store   : structured results go to the cache for the next member
 *
 * With no model configured, step 5 is done by rules over the retrieved items, so the whole
 * path works offline and costs nothing.
 */

export type Concern = "none" | "self_harm" | "partner_violence" | "partner_control";

const CRISIS = [
  "kill myself",
  "end my life",
  "end it all",
  "suicide",
  "don't want to live",
  "dont want to live",
  "hurt myself",
  "jeena nahi",
  "marna chahta",
  "marna chahti",
];
const VIOLENCE = [
  "hits me",
  "hit me",
  "slapped me",
  "beats me",
  "threatened to kill",
  "maarta hai",
  "maarti hai",
];
const CONTROL = [
  "takes my salary",
  "checks my phone",
  "won't let me see",
  "not allowed to meet",
  "locks me",
];

export function keywordConcern(text: string): Concern {
  const t = text.toLowerCase();
  if (CRISIS.some((w) => t.includes(w))) return "self_harm";
  if (VIOLENCE.some((w) => t.includes(w))) return "partner_violence";
  if (CONTROL.some((w) => t.includes(w))) return "partner_control";
  return "none";
}

export interface Pick {
  id: string;
  kind: Doc["kind"];
  title: string;
}

export interface ReplyResult {
  reply: string;
  picks: Pick[];
  followUp: string | null;
  concern: Concern;
  source: "model" | "rules" | "safety";
}

export interface QuestionsResult {
  questions: string[];
  source: "model" | "rules" | "cache";
}

export interface StoryResult {
  story: Story;
  source: "model" | "library" | "cache";
}

export class OverBudget extends Error {}

export interface Cache {
  get(key: string): unknown;
  set(key: string, value: unknown): void;
}

export class MemoryCache implements Cache {
  readonly map = new Map<string, unknown>();
  get(key: string) {
    return this.map.get(key);
  }
  set(key: string, value: unknown) {
    this.map.set(key, value);
  }
}

export interface HarnessOptions {
  knowledge: Knowledge;
  /** Null runs the free rules path. */
  model: LanguageModel | null;
  modelName: string;
  cache?: Cache;
  /** Tokens a member may use per day before the app's rules take over. */
  dailyTokens?: number;
  now?: () => Date;
}

const replySchema = z.object({
  action: z.enum(["answer", "search"]),
  query: z.string().max(120).optional(),
  reply: z.string().max(1200).optional(),
  picks: z.array(z.string()).max(3).optional(),
  followUp: z.string().max(200).optional(),
  concern: z.enum(["none", "self_harm", "partner_violence", "partner_control"]),
});

const questionsSchema = z.object({ questions: z.array(z.string().min(8).max(200)).min(3).max(5) });

const storyDraft = z.object({
  title: z.string().min(3).max(60),
  hook: z.string().min(3).max(100),
  cast: z.tuple([z.string().min(2), z.string().min(2)]),
  frames: z
    .array(
      z.object({
        kicker: z.string().min(3),
        caption: z.string(),
        lines: z
          .array(
            z.object({
              who: z.string().min(2),
              text: z.string().min(1),
              side: z.enum(["left", "right"]),
            }),
          )
          .max(2)
          .optional(),
      }),
    )
    .min(3)
    .max(5),
  lesson: z.object({
    heard: z.string().min(1),
    meant: z.string().min(3),
    title: z.string().min(3),
    insight: z.string().min(3),
    tryThis: z.string().min(3),
  }),
  guide: z.object({
    short: z.string().min(3),
    steps: z.array(z.string().min(3)).min(3).max(5),
    say: z.array(z.string().min(3)).min(1).max(2),
    avoid: z.array(z.string().min(3)).min(1).max(2),
  }),
  practice: z.object({
    as: z.string().min(3),
    line: z.string().min(3),
    skill: z.string().min(3),
    tip: z.string().min(3),
  }),
});

const COACH = `You are the coach in Surrender, a private relationship app for adults in India.
- Warm, plain words. Short: at most 110 words. Match the member's language (English or Hinglish).
- Listen first: reflect what you heard in one sentence, then one practical idea, then end with one question.
- Never diagnose, never take sides against a partner, never shame. You are an AI, not a therapist.
- Suggest at most two items from LIBRARY, by their exact id, only when they truly help.
- If the message suggests self-harm, violence, or being controlled, set "concern" accordingly.
- If LIBRARY lacks what you need, reply with {"action":"search","query":"…"} once; otherwise {"action":"answer", …}.`;

const describe = (m: Member) =>
  [
    m.gender ?? "gender not given",
    `${clampAge(m.age)}`,
    m.situation ?? m.stage,
    m.kids ? "has children" : null,
    m.needs?.length ? `going through: ${m.needs.join(", ")}` : null,
  ]
    .filter(Boolean)
    .join(", ");

const library = (docs: Doc[]) =>
  docs.map((d) => `[${d.id}] (${d.kind}) ${d.title} — ${d.text.slice(0, 220)}`).join("\n");

export class Harness {
  private spent = new Map<string, { day: string; tokens: number }>();
  readonly usage: UsageRecord[] = [];

  constructor(private readonly o: HarnessOptions) {}

  /** Wire this into the model's usage logger. */
  record = (memberKey: string) => (r: UsageRecord) => {
    this.usage.push(r);
    const day = (this.o.now?.() ?? new Date()).toISOString().slice(0, 10);
    const s = this.spent.get(memberKey);
    const tokens = r.inputTokens + r.outputTokens;
    this.spent.set(
      memberKey,
      s && s.day === day ? { day, tokens: s.tokens + tokens } : { day, tokens },
    );
  };

  private checkBudget(memberKey: string) {
    const day = (this.o.now?.() ?? new Date()).toISOString().slice(0, 10);
    const s = this.spent.get(memberKey);
    if (s && s.day === day && s.tokens >= (this.o.dailyTokens ?? 40_000))
      throw new OverBudget("daily budget");
  }

  private key(task: string, m: Member, extra = "") {
    return `${task}:${hash(
      [
        m.gender ?? "-",
        clampAge(m.age),
        m.stage,
        m.situation ?? "-",
        m.kids ? "k" : "-",
        [...(m.needs ?? [])].sort().join(","),
        extra,
      ].join("|"),
    ).toString(36)}`;
  }

  /** Words for what the member is going through, from the need nodes in the graph. */
  private needQuery(m: Member): string {
    const words = (m.needs ?? []).map((n) => this.o.knowledge.get(`need:${n}`)?.text ?? n);
    return [...words, m.situation ?? m.stage].join(" ");
  }

  // ---------- Coach chat ----------

  async reply(input: {
    member: Member;
    message: string;
    history?: ChatMessage[] | undefined;
    memberKey?: string | undefined;
  }): Promise<ReplyResult> {
    const { member, message } = input;
    const quick = keywordConcern(message);
    if (quick !== "none") return this.safe(quick, member.gender);

    // What the message itself signals joins what the app already knew.
    const said = this.o.knowledge.detectNeeds(message);
    const who: Member = {
      ...member,
      needs: [...new Set([...said, ...(member.needs ?? [])])].slice(0, 4),
    };
    let docs = this.o.knowledge.search(message, who);
    if (!this.o.model) return this.rulesReply(who, docs);
    this.checkBudget(input.memberKey ?? "anon");

    const history = (input.history ?? []).slice(-6);
    for (let round = 0; round < 2; round++) {
      const { value } = await this.o.model.generateJson({
        job: "coach",
        model: this.o.modelName,
        system: [
          { text: COACH },
          { text: `MEMBER: ${describe(who)}\n\nLIBRARY:\n${library(docs)}` },
        ],
        messages: [...history, { role: "user", content: message }],
        maxTokens: 400,
        schema: replySchema,
      });
      if (!value) break;
      if (value.concern !== "none") return this.safe(value.concern, member.gender);
      if (value.action === "search" && value.query && round === 0) {
        const more = this.o.knowledge.search(value.query, who, { limit: 4 });
        docs = [...docs, ...more.filter((d) => !docs.includes(d))];
        continue;
      }
      if (!value.reply) break;
      const allowed = new Map(docs.map((d) => [d.id, d]));
      return {
        reply: value.reply.trim(),
        picks: (value.picks ?? [])
          .map((id) => allowed.get(id))
          .filter((d): d is Doc => !!d)
          .slice(0, 2)
          .map((d) => ({ id: d.id, kind: d.kind, title: d.title })),
        followUp: value.followUp ?? null,
        concern: "none",
        source: "model",
      };
    }
    return this.rulesReply(who, docs);
  }

  private safe(concern: Concern, gender: "man" | "woman" | null): ReplyResult {
    const kind =
      concern === "self_harm"
        ? "self_harm"
        : concern === "partner_violence"
          ? "partner_violence"
          : "partner_control";
    return {
      reply: fixedResponse(kind, "en", gender),
      picks: [],
      followUp: null,
      concern,
      source: "safety",
    };
  }

  /** The free path: an honest, short reply built from the best guide or lesson found. */
  private rulesReply(member: Member, docs: Doc[]): ReplyResult {
    const lesson = docs.find((d) => d.kind === "lesson") ?? docs.find((d) => d.kind === "guide");
    const question = docs.find((d) => d.kind === "question");
    const opener = "Thank you for telling me. That sounds like a lot to hold.";
    const tip =
      lesson?.kind === "lesson" ? lesson.title.toLowerCase() : lesson?.text.split(". ")[0]?.trim();
    const idea = tip ? ` Something that often helps: ${tip}.` : "";
    const ask = question
      ? ` ${question.title}`
      : " What feels most important to you about it right now?";
    return {
      reply: `${opener}${idea}${ask}`.replace("..", "."),
      picks: docs.slice(0, 2).map((d) => ({ id: d.id, kind: d.kind, title: d.title })),
      followUp: question?.title ?? null,
      concern: "none",
      source: "rules",
    };
  }

  // ---------- Questions written for the member ----------

  async questions(input: {
    member: Member;
    memberKey?: string | undefined;
  }): Promise<QuestionsResult> {
    const { member } = input;
    const key = this.key("questions", member);
    const hit = this.o.cache?.get(key) as string[] | undefined;
    if (hit) return { questions: hit, source: "cache" };
    const docs = this.o.knowledge.search(this.needQuery(member), member, {
      kinds: ["question", "lesson", "guide"],
    });
    let out: string[] | null = null;
    if (this.o.model) {
      this.checkBudget(input.memberKey ?? "anon");
      const { value } = await this.o.model.generateJson({
        job: "coach",
        model: this.o.modelName,
        system: [
          {
            text: "Write 3 short, warm reflection questions for this member of a relationship app in India. Each under 25 words, specific to their situation and what they're going through, never clinical, never leading. Base them on LIBRARY but don't copy it.",
          },
          { text: `MEMBER: ${describe(member)}\n\nLIBRARY:\n${library(docs)}` },
        ],
        messages: [{ role: "user", content: "Write the questions as JSON." }],
        maxTokens: 300,
        schema: questionsSchema,
      });
      out = value?.questions.slice(0, 3) ?? null;
    }
    const source = out ? "model" : "rules";
    out ??= docs
      .filter((d) => d.kind === "question")
      .slice(0, 3)
      .map((d) => d.title);
    if (out.length < 3)
      out = [
        ...out,
        "What would make this week a little lighter?",
        "Who could you talk to honestly about this?",
        "What do you need more of right now?",
      ].slice(0, 3);
    // Only model answers are worth sharing; the rules path is free to recompute.
    if (source === "model") this.o.cache?.set(key, out);
    return { questions: out, source };
  }

  // ---------- A story written for the member ----------

  async story(input: {
    member: Member;
    topic?: Topic | undefined;
    memberKey?: string | undefined;
  }): Promise<StoryResult> {
    const { member, topic } = input;
    const key = this.key("story", member, topic ?? "");
    const hit = this.o.cache?.get(key) as Story | undefined;
    if (hit) return { story: hit, source: "cache" };
    const query = `${topic ?? ""} ${this.needQuery(member)}`;
    const docs = this.o.knowledge.search(query, member, {
      kinds: ["story", "guide", "lesson"],
      topic,
      limit: 5,
    });
    const best = docs.find((d) => d.kind === "story");
    const sources = [
      ...new Set(
        docs
          .flatMap((d) => d.links)
          .filter((l) => l.startsWith("src:"))
          .map((l) => l.slice(4)),
      ),
    ];

    if (this.o.model && sources.length) {
      this.checkBudget(input.memberKey ?? "anon");
      const { value } = await this.o.model.generateJson({
        job: "coach",
        model: this.o.modelName,
        system: [
          {
            text: "Write a short illustrated story (3 to 5 frames) for a relationship app in India, for this member. Real, everyday Indian settings and names. The story shows a common moment, what was really meant underneath, and a better way through. No therapy jargon, no blame, no sexual content. Ground the lesson in LIBRARY.",
          },
          { text: `MEMBER: ${describe(member)}\n\nLIBRARY:\n${library(docs)}` },
        ],
        messages: [{ role: "user", content: "Write the story as JSON." }],
        maxTokens: 1500,
        schema: storyDraft,
      });
      if (value) {
        const candidate = {
          ...value,
          id: `ai-${hash(`${key}:${value.title}`).toString(36)}`,
          ages: [clampAge(member.age), clampAge(member.age)] as [number, number],
          stages: [member.stage],
          ...(member.situation ? { situations: [member.situation] } : {}),
          topic: topic ?? best?.topics[0] ?? "communication",
          sourceIds: sources.slice(0, 2),
        };
        const parsed = storySchema.safeParse(candidate);
        if (parsed.success && keywordConcern(JSON.stringify(parsed.data)) === "none") {
          this.o.cache?.set(key, parsed.data);
          return { story: parsed.data, source: "model" };
        }
      }
    }
    // The free path: the library story that fits best.
    const fallback =
      engine.stories.find((s) => s.id === best?.id) ??
      engine.stories.find((s) =>
        this.o.knowledge.fits(this.o.knowledge.get(s.id) as Doc, member),
      ) ??
      engine.stories[0];
    if (!fallback) throw new Error("No stories in the library");
    return { story: fallback, source: "library" };
  }
}

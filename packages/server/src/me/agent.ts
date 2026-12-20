import {
  buildKnowledge,
  Harness,
  MemoryCache,
  OverBudget,
  type LessonInput,
  type NeedInput,
} from "@sova/ai";
import { growthLessons } from "@sova/shared/content";
import { needInfo, needs as needIds } from "@sova/shared/insight";
import type { Topic } from "@sova/shared/engine";
import { z } from "zod";
import { BudgetExceeded } from "@sova/ai";
import { budgetedModel } from "../ai-budget";
import { asMember } from "../db";
import { errors, json } from "../http";
import type { MeDeps } from "./deps";
import { situations, type Situation } from "./state";

/**
 * The coach agent, in-process behind the AI gateway (kill-list PR E: the standalone
 * agent server and direct client calls are deleted). The harness runs here with the
 * gateway as its model (route "agent": Gemini first, Claude fallback, provider chosen
 * by eval per Q3); the app only ever calls this backend route. This route:
 *
 *   1. verifies the member (done by the `me` handler),
 *   2. builds the member's profile from the database, so the app can't spoof it,
 *   3. counts the call against a daily limit,
 *   4. serves questions and stories from the shared Postgres cache when it can,
 *   5. runs the harness with a hashed member key for its token budget,
 *   6. answers `{ fallback: true }` on any failure, and the app uses its on-device rules.
 */
export interface AgentConfig {
  /** Agent calls a member may make per day, all three tasks together. */
  dailyCalls: number;
  /** How long a cached question set or story is served before it is written again. */
  cacheDays: number;
  /** Test seam: a harness stand-in. Production builds one from the gateway model. */
  harness?: Pick<Harness, "reply" | "questions" | "story">;
}

let sharedKnowledge: ReturnType<typeof buildKnowledge> | null = null;
function harnessFor(
  deps: MeDeps,
  memberId: string,
): Pick<Harness, "reply" | "questions" | "story"> {
  if (deps.agent?.harness) return deps.agent.harness;
  sharedKnowledge ??= buildKnowledge({
    lessons: growthLessons as LessonInput[],
    needs: needIds.map((id): NeedInput => ({
      id,
      plain: needInfo[id].plain,
      topics: needInfo[id].topics,
      lessons: needInfo[id].lessons,
      words: needInfo[id].words,
    })),
  });
  // Per-member harness so the gateway budget wrapper scopes caps and usage
  // recording to this member; the knowledge graph is shared.
  return new Harness({
    knowledge: sharedKnowledge,
    model: budgetedModel(deps.model, deps.sql, memberId, deps.aiBudget),
    modelName: "agent",
    cache: new MemoryCache(),
  });
}

const engineStage: Record<Situation, "exploring" | "dating" | "settling" | "committed"> = {
  single: "exploring",
  looking: "exploring",
  matchmaking: "settling",
  dating: "dating",
  relationship: "dating",
  complicated: "dating",
  engaged: "settling",
  married: "committed",
  separated: "exploring",
  divorced: "exploring",
  widowed: "exploring",
};

const fromStatus = (status: string): Situation =>
  (["dating", "engaged", "married"] as const).find((s) => s === status) ?? "single";

const topic = z.string().regex(/^[a-z_]{2,24}$/);
const needs = z
  .array(z.string().regex(/^[a-z_]{2,24}$/))
  .max(5)
  .default([]);
const inputs = {
  reply: z.object({
    message: z.string().trim().min(1).max(4000),
    history: z
      .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().max(4000) }))
      .max(20)
      .default([]),
    needs,
  }),
  questions: z.object({ needs }),
  story: z.object({ needs, topic: topic.optional() }),
};
export type AgentTask = keyof typeof inputs;

export interface AgentMember {
  gender: "man" | "woman" | null;
  age: number;
  stage: "exploring" | "dating" | "settling" | "committed";
  situation: Situation;
  kids: boolean;
  needs: string[];
}

export function ageOn(dob: string | Date, now: Date): number {
  const d = new Date(dob);
  let age = now.getUTCFullYear() - d.getUTCFullYear();
  const m = now.getUTCMonth() - d.getUTCMonth();
  if (m < 0 || (m === 0 && now.getUTCDate() < d.getUTCDate())) age--;
  return age;
}

/**
 * The cache key for questions and stories: the profile pattern only. Age is bucketed in
 * five-year bands so near-identical members share answers.
 */
export function cacheKey(task: "questions" | "story", m: AgentMember, topicId?: string): string {
  const band = Math.floor(Math.min(Math.max(m.age, 18), 69) / 5) * 5;
  return [
    task,
    m.gender ?? "x",
    band,
    m.situation,
    m.kids ? "k" : "-",
    [...m.needs].sort().join("+") || "none",
    topicId ?? "any",
  ].join(":");
}

async function sha256(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)]
    .slice(0, 12)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

const fallback = (reason: string, status = 200) => json({ fallback: true, reason }, status);

/** POST /me/agent/:task (reply, questions, story). */
export async function agentTask(
  deps: MeDeps,
  memberId: string,
  task: string,
  body: unknown,
): Promise<Response> {
  if (!(task in inputs)) return errors.notFound();
  const parsed = inputs[task as AgentTask].safeParse(body ?? {});
  if (!parsed.success) return errors.invalid();
  const input = parsed.data as {
    needs: string[];
    topic?: string;
    message?: string;
    history?: { role: "user" | "assistant"; content: string }[];
  };
  const config = deps.agent;
  const now = (deps.now ?? (() => new Date()))();

  const prepared = await asMember(deps.sql, memberId, async (tx) => {
    const [p] = await tx<
      {
        date_of_birth: Date;
        relationship_status: string;
        gender: "man" | "woman" | null;
        situation: Situation | null;
        has_kids: boolean;
        under_review: boolean;
      }[]
    >`select date_of_birth, relationship_status, gender, situation, has_kids, under_review
        from core.profiles where id = ${memberId}`;
    if (!p) return null;
    const used = (await tx<{ n: number }[]>`select ops.count_agent_call(${memberId}::uuid) as n`)[0]
      ?.n;
    const situation =
      p.situation && situations.includes(p.situation)
        ? p.situation
        : fromStatus(p.relationship_status);
    const member: AgentMember = {
      gender: p.gender,
      age: ageOn(p.date_of_birth, now),
      stage: engineStage[situation],
      situation,
      kids: p.has_kids,
      needs: input.needs,
    };
    return { member, used: used ?? 1, restricted: p.under_review };
  });
  if (!prepared) return errors.notFound();
  if (prepared.restricted) return fallback("restricted");
  if (prepared.used > (config?.dailyCalls ?? 40)) return fallback("daily_limit");

  const { member } = prepared;
  const key =
    task === "reply" ? null : cacheKey(task as "questions" | "story", member, input.topic);
  const maxAge = `${config?.cacheDays ?? 30} days`;
  if (key) {
    const [hit] = await deps.sql<{ payload: unknown }[]>`
      select ops.ai_cache_get(${key}, ${maxAge}::interval) as payload`;
    if (hit?.payload) return json({ ...(hit.payload as object), source: "cache" });
  }
  const started = Date.now();
  try {
    const memberKey = await sha256(`agent:${memberId}`);
    const harness = harnessFor(deps, memberId);
    const result =
      task === "reply"
        ? await harness.reply({
            member,
            message: input.message ?? "",
            history: input.history,
            memberKey,
          })
        : task === "questions"
          ? await harness.questions({ member, memberKey })
          : await harness.story({ member, memberKey, topic: input.topic as Topic | undefined });
    deps.log("agent_call", {
      member: memberId,
      task,
      source: result.source,
      ms: Date.now() - started,
    });
    // Only answers the model wrote are worth sharing; rules and library answers are free.
    if (key && result.source === "model") {
      const { source: _source, ...payload } = result as unknown as Record<string, unknown>;
      await deps.sql`select ops.ai_cache_put(${key}, ${task}, ${deps.sql.json(payload as never)}, ${"agent"})`;
    }
    return json(result);
  } catch (error) {
    deps.log(
      "agent_call",
      {
        member: memberId,
        task,
        error: error instanceof Error ? error.name : "unknown",
        ms: Date.now() - started,
      },
      error,
    );
    return fallback(
      error instanceof OverBudget || error instanceof BudgetExceeded
        ? "over_budget"
        : "agent_failed",
    );
  }
}

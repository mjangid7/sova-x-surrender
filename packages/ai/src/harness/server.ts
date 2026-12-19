/**
 * The coach agent as a small HTTP server, for local development and any Node host.
 *
 *   pnpm --filter @surrender/ai agent        (listens on 127.0.0.1:8787, see listen.ts)
 *
 * Put GEMINI_API_KEY in packages/ai/.env.local (gitignored). Without it the server runs the
 * free rules path, so the app still works offline. In production the same handlers move
 * into a server function next to the database
 * (docs/implementation/08-coach-agent-harness.md).
 */
import { timingSafeEqual } from "node:crypto";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { situations, stages, topics } from "@surrender/shared/engine";
// Lessons and needs still live in the app; they move to @surrender/shared before production.
import { growthLessons } from "../../../../apps/mobile/src/learn/growth";
import { needInfo, needs } from "../../../../apps/mobile/src/learn/insight";
import { Harness, OverBudget, type Cache } from "./agent";
import { costOf, GEMINI_MODELS, GeminiModel, type ThinkingLevel } from "./gemini";
import { buildKnowledge, type LessonInput, type NeedInput } from "./knowledge";
import { listenPlan } from "./listen";

const here = dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.AGENT_PORT ?? 8787);
const modelName = process.env.GEMINI_MODEL ?? GEMINI_MODELS.lite;
const thinking = (process.env.GEMINI_THINKING ?? "LOW").toUpperCase() as ThinkingLevel;
const apiKey = process.env.GEMINI_API_KEY?.trim();
/**
 * When set, every request must carry `authorization: Bearer <AGENT_SECRET>`: the backend's
 * `me` function holds it, so the public can't reach the agent (docs/implementation/09-backend.md).
 * Without it the server listens on this machine only, for local development (listen.ts).
 */
const { host: HOST, secret } = listenPlan(process.env);

function authorised(req: IncomingMessage): boolean {
  if (!secret) return true;
  const given = Buffer.from(req.headers.authorization ?? "");
  const wanted = Buffer.from(`Bearer ${secret}`);
  return given.length === wanted.length && timingSafeEqual(given, wanted);
}

/** A cache that survives restarts, in a gitignored file. */
class FileCache implements Cache {
  private map: Record<string, unknown> = {};
  constructor(private readonly file: string) {
    try {
      this.map = JSON.parse(readFileSync(file, "utf8")) as Record<string, unknown>;
    } catch {
      this.map = {};
    }
  }
  get(k: string) {
    return this.map[k];
  }
  set(k: string, v: unknown) {
    this.map[k] = v;
    mkdirSync(dirname(this.file), { recursive: true });
    writeFileSync(this.file, JSON.stringify(this.map));
  }
}

const knowledge = buildKnowledge({
  lessons: growthLessons as LessonInput[],
  needs: needs.map((id): NeedInput => ({
    id,
    plain: needInfo[id].plain,
    topics: needInfo[id].topics,
    lessons: needInfo[id].lessons,
    words: needInfo[id].words,
  })),
});

let spentUsd = 0;
let currentMember = "anon";
const model = apiKey
  ? new GeminiModel(
      apiKey,
      (r) => {
        harness.record(currentMember)(r);
        spentUsd += costOf(r.model, r.inputTokens, r.outputTokens);
        console.log(
          `[agent] ${r.model} in=${r.inputTokens} out=${r.outputTokens} ${r.ms}ms · total $${spentUsd.toFixed(4)}`,
        );
      },
      fetch,
      { thinking, project: process.env.GEMINI_PROJECT, location: process.env.GEMINI_LOCATION },
    )
  : null;
const harness = new Harness({
  knowledge,
  model,
  modelName,
  cache: new FileCache(join(here, "../../.cache/agent-cache.json")),
  dailyTokens: Number(process.env.AGENT_DAILY_TOKENS ?? 40_000),
});

const member = z.object({
  gender: z.enum(["man", "woman"]).nullable(),
  age: z.number(),
  stage: z.enum(stages),
  situation: z.enum(situations).optional(),
  kids: z.boolean().optional(),
  needs: z.array(z.string()).max(5).optional(),
});
const memberKey = z.string().max(80).optional();
const bodies = {
  reply: z.object({
    member,
    memberKey,
    message: z.string().min(1).max(4000),
    history: z
      .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().max(4000) }))
      .max(20)
      .optional(),
  }),
  questions: z.object({ member, memberKey }),
  story: z.object({ member, memberKey, topic: z.enum(topics).optional() }),
};

async function readJson(req: IncomingMessage): Promise<unknown> {
  let raw = "";
  for await (const chunk of req) raw += String(chunk);
  return raw ? (JSON.parse(raw) as unknown) : {};
}

function send(res: ServerResponse, status: number, data: unknown) {
  res.writeHead(status, {
    "content-type": "application/json",
    "access-control-allow-origin": "*",
    "access-control-allow-headers": "content-type, authorization",
  });
  res.end(JSON.stringify(data));
}

async function handle(route: string, raw: unknown) {
  if (route === "reply") {
    const input = bodies.reply.parse(raw);
    currentMember = input.memberKey ?? "anon";
    return harness.reply(input);
  }
  if (route === "questions") {
    const input = bodies.questions.parse(raw);
    currentMember = input.memberKey ?? "anon";
    return harness.questions(input);
  }
  if (route === "story") {
    const input = bodies.story.parse(raw);
    currentMember = input.memberKey ?? "anon";
    return harness.story(input);
  }
  return null;
}

createServer((req, res) => {
  void (async () => {
    if (req.method === "OPTIONS") return send(res, 204, {});
    if (!authorised(req)) return send(res, 401, { error: "unauthorised" });
    if (req.method === "GET" && req.url === "/health")
      return send(res, 200, {
        ok: true,
        model: model ? modelName : "rules",
        docs: knowledge.size,
        spentUsd,
      });
    if (req.method !== "POST" || !req.url?.startsWith("/coach/"))
      return send(res, 404, { error: "not_found" });
    try {
      const result = await handle(req.url.slice("/coach/".length), await readJson(req));
      if (result === null) return send(res, 404, { error: "not_found" });
      send(res, 200, result);
    } catch (e) {
      if (e instanceof OverBudget) return send(res, 429, { error: "over_budget", fallback: true });
      if (e instanceof z.ZodError) return send(res, 400, { error: "bad_request" });
      console.error("[agent]", e);
      send(res, 502, { error: "agent_failed", fallback: true });
    }
  })();
}).listen(PORT, HOST, () => {
  console.log(
    `[agent] coach agent on ${HOST}:${PORT} · ${model ? `${modelName}, thinking ${thinking}${process.env.GEMINI_PROJECT ? ", Agent Platform" : ""}` : "rules (no GEMINI_API_KEY)"}${secret ? " · secret required" : ""} · ${knowledge.size} items in the graph`,
  );
});

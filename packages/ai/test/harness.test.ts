import { describe, expect, it } from "vitest";
import { growthLessons } from "../../../apps/mobile/src/learn/growth";
import { needInfo, needs } from "../../../apps/mobile/src/learn/insight";
import { FakeModel } from "../src/fake";
import type { JsonRequest } from "../src/llm";
import { Harness, keywordConcern, MemoryCache, OverBudget } from "../src/harness/agent";
import { GeminiModel } from "../src/harness/gemini";
import { buildKnowledge, type LessonInput, type Member } from "../src/harness/knowledge";
import { listenPlan } from "../src/harness/listen";

const knowledge = buildKnowledge({
  lessons: growthLessons as LessonInput[],
  needs: needs.map((id) => ({
    id,
    plain: needInfo[id].plain,
    topics: needInfo[id].topics,
    lessons: needInfo[id].lessons,
    words: needInfo[id].words,
  })),
});

const woman: Member = {
  gender: "woman",
  age: 29,
  stage: "committed",
  situation: "married",
  kids: false,
  needs: ["stress"],
};
const json = (handler: (r: JsonRequest<unknown>) => unknown) => new FakeModel(undefined, handler);

describe("knowledge graph", () => {
  it("holds the whole library", () => {
    expect(knowledge.size).toBeGreaterThan(600);
  });

  it("only returns what fits the member", () => {
    const docs = knowledge.search("fights at home about chores and in-laws", woman, { limit: 20 });
    expect(docs.length).toBeGreaterThan(3);
    for (const d of docs) expect(knowledge.fits(d, woman)).toBe(true);
    expect(docs.some((d) => d.audience === "men")).toBe(false);
    expect(docs.some((d) => d.situations && !d.situations.includes("married"))).toBe(false);
  });

  it("follows needs through the graph to their topics and lessons", () => {
    const docs = knowledge.search("", { ...woman, needs: ["loneliness"] }, { limit: 8 });
    expect(docs.some((d) => d.topics.includes("friends"))).toBe(true);
  });
});

describe("coach replies", () => {
  it("never sends crisis messages to the model", async () => {
    const model = json(() => ({}));
    const h = new Harness({ knowledge, model, modelName: "m" });
    const r = await h.reply({ member: woman, message: "I don't want to live any more" });
    expect(r.source).toBe("safety");
    expect(r.reply).toMatch(/14416/);
    expect(model.jsonRequests).toHaveLength(0);
    expect(keywordConcern("he hits me when drunk")).toBe("partner_violence");
  });

  it("answers with the model, keeping only picks it was shown", async () => {
    const model = json((r) => {
      const shown = /\[([a-z0-9-]+)\]/.exec(String(r.system[1]?.text))?.[1];
      return {
        action: "answer",
        reply: "That sounds exhausting.",
        picks: [shown, "made-up-id"],
        concern: "none",
      };
    });
    const h = new Harness({ knowledge, model, modelName: "m" });
    const r = await h.reply({ member: woman, message: "I do all the housework and I'm exhausted" });
    expect(r.source).toBe("model");
    expect(r.picks).toHaveLength(1);
    expect(r.picks[0]?.id).not.toBe("made-up-id");
  });

  it("allows one extra search, then answers", async () => {
    let calls = 0;
    const model = json(() =>
      ++calls === 1
        ? { action: "search", query: "in-laws visiting every weekend", concern: "none" }
        : { action: "answer", reply: "Let's think about weekends.", concern: "none" },
    );
    const h = new Harness({ knowledge, model, modelName: "m" });
    const r = await h.reply({ member: woman, message: "My mother-in-law" });
    expect(calls).toBe(2);
    expect(r.reply).toMatch(/weekends/);
  });

  it("never sends a man to the women-only helpline", async () => {
    const model = json(() => ({ action: "answer", reply: "…", concern: "partner_violence" }));
    const r = await new Harness({ knowledge, model, modelName: "m" }).reply({
      member: { ...woman, gender: "man" },
      message: "She throws things at me",
    });
    expect(r.source).toBe("safety");
    expect(r.reply).not.toMatch(/181/);
    expect(r.reply).toMatch(/112/);
  });

  it("turns a concern the model spots into the fixed safe reply", async () => {
    const model = json(() => ({ action: "answer", reply: "…", concern: "partner_control" }));
    const r = await new Harness({ knowledge, model, modelName: "m" }).reply({
      member: woman,
      message: "He decides who I can see",
    });
    expect(r.source).toBe("safety");
    expect(r.reply).toMatch(/181/);
  });

  it("reads needs from the message and keeps safety items out of everyday problems", async () => {
    const r = await new Harness({ knowledge, model: null, modelName: "rules" }).reply({
      member: { ...woman, needs: [] },
      message: "I do all the housework and my husband says he helps",
    });
    expect(r.picks.some((p) => knowledge.get(p.id)?.topics.includes("safety"))).toBe(false);
    expect(r.picks.some((p) => knowledge.get(p.id)?.topics.includes("home"))).toBe(true);
  });

  it("works with no model at all, for free", async () => {
    const r = await new Harness({ knowledge, model: null, modelName: "rules" }).reply({
      member: woman,
      message: "We keep fighting about money",
    });
    expect(r.source).toBe("rules");
    expect(r.reply.length).toBeGreaterThan(20);
  });

  it("stops at the daily budget", async () => {
    const model = json(() => ({ action: "answer", reply: "ok", concern: "none" }));
    const h = new Harness({ knowledge, model, modelName: "m", dailyTokens: 100 });
    h.record("asha")({
      job: "coach",
      model: "m",
      servedBy: "x",
      inputTokens: 90,
      outputTokens: 20,
      cacheReadTokens: 0,
      cacheWriteTokens: 0,
      ms: 1,
      stopReason: "end_turn",
    });
    await expect(
      h.reply({ member: woman, message: "hello there", memberKey: "asha" }),
    ).rejects.toBeInstanceOf(OverBudget);
  });
});

describe("questions and stories written for the member", () => {
  it("writes questions once, then serves the cache to the next member like them", async () => {
    const model = json(() => ({
      questions: [
        "What feels heaviest this week?",
        "Who helps you rest?",
        "What could you put down?",
      ],
    }));
    const h = new Harness({ knowledge, model, modelName: "m", cache: new MemoryCache() });
    const first = await h.questions({ member: woman });
    const second = await h.questions({ member: { ...woman } });
    expect(first.source).toBe("model");
    expect(second.source).toBe("cache");
    expect(model.jsonRequests).toHaveLength(1);
  });

  it("writes a story that passes the content schema, citing real sources", async () => {
    const draft = {
      title: "The Sunday list",
      hook: "Who remembers everything?",
      cast: ["Priya", "Arjun"],
      frames: [
        { kicker: "Sunday morning", caption: "Priya writes the week's list again." },
        {
          kicker: "The ask",
          caption: "",
          lines: [{ who: "Priya", text: "Can you own groceries?", side: "left" }],
        },
        { kicker: "A week later", caption: "Arjun did it without a reminder." },
      ],
      lesson: {
        heard: "Can you help?",
        meant: "Can you own it?",
        title: "Own whole jobs",
        insight: "Planning is work too.",
        tryThis: "Hand over one whole job.",
      },
      guide: {
        short: "Share whole jobs.",
        steps: ["List jobs.", "Split them.", "Don't redo."],
        say: ["Groceries are yours now."],
        avoid: ["Keeping score."],
      },
      practice: {
        as: "Arjun",
        line: "Just tell me what to buy.",
        skill: "Handing over",
        tip: "Hand over the noticing too.",
      },
    };
    const h = new Harness({
      knowledge,
      model: json(() => draft),
      modelName: "m",
      cache: new MemoryCache(),
    });
    const r = await h.story({ member: woman, topic: "home" });
    expect(r.source).toBe("model");
    expect(r.story.id).toMatch(/^ai-/);
    expect(r.story.sourceIds.length).toBeGreaterThan(0);
  });

  it("falls back to the best library story when the draft is invalid", async () => {
    const h = new Harness({ knowledge, model: json(() => ({ title: "x" })), modelName: "m" });
    const r = await h.story({ member: woman, topic: "home" });
    expect(r.source).toBe("library");
    expect(r.story.id).not.toMatch(/^ai-/);
  });
});

describe("Gemini adapter", () => {
  it("calls generateContent with the key in a header and reads JSON back", async () => {
    const seen: { url: string; key: string | null; body: Record<string, unknown> }[] = [];
    const fetcher = (async (
      url: string,
      init: { headers: Record<string, string>; body: string },
    ) => {
      seen.push({
        url,
        key: init.headers["x-goog-api-key"] ?? null,
        body: JSON.parse(init.body) as Record<string, unknown>,
      });
      return new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: '{"questions":["One question here?","Two question here?","Three question here?"]}',
                  },
                ],
              },
              finishReason: "STOP",
            },
          ],
          usageMetadata: { promptTokenCount: 500, candidatesTokenCount: 40 },
        }),
      );
    }) as unknown as typeof fetch;
    const usage: number[] = [];
    const model = new GeminiModel("test-key", (r) => usage.push(r.inputTokens), fetcher);
    const h = new Harness({ knowledge, model, modelName: "gemini-3.5-flash-lite" });
    const r = await h.questions({ member: woman });
    expect(r.questions).toHaveLength(3);
    expect(seen[0]?.url).toContain("gemini-3.5-flash-lite:generateContent");
    expect(seen[0]?.key).toBe("test-key");
    expect(seen[0]?.url).not.toContain("test-key");
    expect(usage).toEqual([500]);
  });

  it("asks 3.8 Flash to think LOW, sends no temperature, and can use Agent Platform", async () => {
    const seen: { url: string; body: { generationConfig: Record<string, unknown> } }[] = [];
    const fetcher = (async (url: string, init: { body: string }) => {
      seen.push({
        url,
        body: JSON.parse(init.body) as { generationConfig: Record<string, unknown> },
      });
      return new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: '{"questions":["One question here?","Two question here?","Three question here?"]}',
                  },
                ],
              },
              finishReason: "STOP",
            },
          ],
          usageMetadata: {
            promptTokenCount: 300,
            candidatesTokenCount: 40,
            thoughtsTokenCount: 60,
          },
        }),
      );
    }) as unknown as typeof fetch;
    const out: number[] = [];
    const model = new GeminiModel("k", (r) => out.push(r.outputTokens), fetcher, {
      project: "surrender-dev",
    });
    await new Harness({ knowledge, model, modelName: "gemini-3.8-flash" }).questions({
      member: woman,
    });
    expect(seen[0]?.url).toBe(
      "https://aiplatform.googleapis.com/v1/projects/surrender-dev/locations/global/publishers/google/models/gemini-3.8-flash:generateContent",
    );
    expect(seen[0]?.body.generationConfig.thinkingConfig).toEqual({ thinkingLevel: "LOW" });
    expect(seen[0]?.body.generationConfig.temperature).toBeUndefined();
    expect(out).toEqual([100]);
  });
});

describe("agent server listening", () => {
  it("listens on this machine only without a secret", () => {
    expect(listenPlan({})).toEqual({ host: "127.0.0.1", secret: null });
    expect(listenPlan({ AGENT_SECRET: "s3cret" })).toEqual({ host: "0.0.0.0", secret: "s3cret" });
  });

  it("refuses an open server on the network or in production", () => {
    expect(() => listenPlan({ AGENT_HOST: "0.0.0.0" })).toThrow(/AGENT_SECRET is required/);
    expect(() => listenPlan({ NODE_ENV: "production" })).toThrow(/AGENT_SECRET is required/);
    expect(listenPlan({ AGENT_HOST: "0.0.0.0", AGENT_ALLOW_OPEN: "1" }).host).toBe("0.0.0.0");
  });
});

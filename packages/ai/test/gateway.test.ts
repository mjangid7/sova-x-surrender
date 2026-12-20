import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import {
  AiGateway,
  AllModelsFailed,
  callCost,
  createGateway,
  DEFAULT_ROUTES,
  routesFrom,
  type GatewayUsageRecord,
} from "../src/gateway";
import type { JsonRequest, LanguageModel, TextRequest, UsageRecord } from "../src/llm";

const text = (model: string): TextRequest => ({
  job: "coach",
  model,
  system: [],
  messages: [{ role: "user", content: "hi" }],
  maxTokens: 100,
  effort: "low",
});

const json = (model: string): JsonRequest<{ ok: boolean }> => ({
  ...text(model),
  job: "safety",
  schema: z.object({ ok: z.boolean() }),
});

type Reply = string | "refusal" | Error | "hang" | { partialThenError: string };

/** A provider that answers each model from a script and reports usage like a real adapter. */
function provider(script: Record<string, Reply>, usage: Partial<UsageRecord> = {}) {
  const calls: string[] = [];
  const report = (
    req: Pick<TextRequest, "job" | "model" | "onUsage">,
    stopReason: UsageRecord["stopReason"],
  ) =>
    req.onUsage?.({
      job: req.job,
      model: req.model,
      servedBy: req.model,
      inputTokens: 1000,
      outputTokens: 100,
      cacheReadTokens: 0,
      cacheWriteTokens: 0,
      ms: 1,
      stopReason,
      ...usage,
    });
  const model: LanguageModel = {
    async streamText(req, onText) {
      calls.push(req.model);
      const reply = script[req.model] ?? new Error(`unscripted ${req.model}`);
      if (reply === "hang") return new Promise(() => undefined);
      if (reply instanceof Error) throw reply;
      if (typeof reply === "object") {
        onText(reply.partialThenError);
        throw new Error("stream broke");
      }
      if (reply === "refusal") {
        report(req, "refusal");
        return { text: "", stopReason: "refusal" };
      }
      onText(reply);
      report(req, "end_turn");
      return { text: reply, stopReason: "end_turn" };
    },
    async generateJson<T>(req: JsonRequest<T>) {
      calls.push(req.model);
      const reply = script[req.model] ?? new Error(`unscripted ${req.model}`);
      if (reply instanceof Error) throw reply;
      if (reply === "refusal") {
        report(req, "refusal");
        return { value: null, stopReason: "refusal" as const };
      }
      report(req, "end_turn");
      return { value: req.schema.parse({ ok: true }), stopReason: "end_turn" as const };
    },
  };
  return { model, calls };
}

describe("AiGateway routing", () => {
  it("sends a model id to the provider that serves it", async () => {
    const anthropic = provider({ "claude-haiku-5-5": "from claude" });
    const gemini = provider({ "gemini-3.8-flash": "from gemini" });
    const gateway = new AiGateway({
      providers: { anthropic: anthropic.model, gemini: gemini.model },
    });
    const shown: string[] = [];
    const a = await gateway.streamText(text("claude-haiku-5-5"), (d) => shown.push(d));
    const b = await gateway.streamText(text("gemini-3.8-flash"), (d) => shown.push(d));
    expect([a.text, b.text]).toEqual(["from claude", "from gemini"]);
    expect(anthropic.calls).toEqual(["claude-haiku-5-5"]);
    expect(gemini.calls).toEqual(["gemini-3.8-flash"]);
  });

  it("resolves a route alias to its first model", async () => {
    const anthropic = provider({ "claude-haiku-5-5": "free coach" });
    const gateway = new AiGateway({
      providers: { anthropic: anthropic.model },
      routes: DEFAULT_ROUTES,
    });
    const result = await gateway.streamText(text("coach.free"), () => undefined);
    expect(result.text).toBe("free coach");
  });

  it("skips models whose provider has no key", () => {
    const gateway = new AiGateway({
      providers: { anthropic: provider({}).model },
      routes: DEFAULT_ROUTES,
    });
    expect(gateway.chain("coach.free")).toEqual(["claude-haiku-5-5"]);
    expect(gateway.chain("agent")).toEqual(["claude-haiku-5-5"]);
  });

  it("refuses unknown models and models with no provider", () => {
    const gateway = new AiGateway({ providers: { anthropic: provider({}).model } });
    expect(() => gateway.chain("gpt-9")).toThrow(/Unknown model or route/);
    expect(() => gateway.chain("gemini-3.8-flash")).toThrow(/No gemini provider/);
  });

  it("rejects a route that names an unknown model at start-up", () => {
    expect(
      () => new AiGateway({ providers: {}, routes: { "coach.free": ["claude-haiku-9"] } }),
    ).toThrow(/unknown model/);
    expect(() => new AiGateway({ providers: {}, routes: { empty: [] } })).toThrow(/no models/);
  });
});

describe("AiGateway fallback", () => {
  it("moves to the next model, at another provider, when one errors", async () => {
    const anthropic = provider({ "claude-haiku-5-5": new Error("overloaded") });
    const gemini = provider({ "gemini-3.8-flash": "from gemini" });
    const onFallback = vi.fn();
    const gateway = new AiGateway({
      providers: { anthropic: anthropic.model, gemini: gemini.model },
      routes: DEFAULT_ROUTES,
      onFallback,
    });
    const result = await gateway.streamText(text("coach.free"), () => undefined);
    expect(result.text).toBe("from gemini");
    expect(onFallback).toHaveBeenCalledWith({
      route: "coach.free",
      from: "claude-haiku-5-5",
      to: "gemini-3.8-flash",
      reason: "overloaded",
    });
  });

  it("moves on after a refusal that showed no text", async () => {
    const anthropic = provider({ "claude-opus-5-5": "refusal", "claude-sonnet-5-5": "sonnet" });
    const gateway = new AiGateway({
      providers: { anthropic: anthropic.model },
      routes: DEFAULT_ROUTES,
    });
    const result = await gateway.streamText(text("claude-opus-5-5"), () => undefined);
    expect(result.text).toBe("sonnet");
    expect(anthropic.calls).toEqual(["claude-opus-5-5", "claude-sonnet-5-5"]);
  });

  it("returns a refusal from the last model as it is", async () => {
    const anthropic = provider({ "claude-sonnet-5-5": "refusal" });
    const gateway = new AiGateway({ providers: { anthropic: anthropic.model } });
    const result = await gateway.streamText(text("claude-sonnet-5-5"), () => undefined);
    expect(result.stopReason).toBe("refusal");
  });

  it("never restarts a reply that has already shown text", async () => {
    const anthropic = provider({
      "claude-haiku-5-5": { partialThenError: "half an answer" },
    });
    const gemini = provider({ "gemini-3.8-flash": "second answer" });
    const gateway = new AiGateway({
      providers: { anthropic: anthropic.model, gemini: gemini.model },
      routes: DEFAULT_ROUTES,
    });
    const shown: string[] = [];
    await expect(gateway.streamText(text("coach.free"), (d) => shown.push(d))).rejects.toThrow(
      "stream broke",
    );
    expect(shown).toEqual(["half an answer"]);
    expect(gemini.calls).toEqual([]);
  });

  it("times out a model that does not answer and tries the next", async () => {
    const anthropic = provider({ "claude-haiku-5-5": "hang" });
    const gemini = provider({ "gemini-3.8-flash": "from gemini" });
    const gateway = new AiGateway({
      providers: { anthropic: anthropic.model, gemini: gemini.model },
      routes: DEFAULT_ROUTES,
      timeoutMs: 20,
    });
    const result = await gateway.streamText(text("coach.free"), () => undefined);
    expect(result.text).toBe("from gemini");
  });

  it("throws AllModelsFailed with every reason when the whole chain fails", async () => {
    const gateway = new AiGateway({
      providers: {
        anthropic: provider({ "claude-haiku-5-5": new Error("down") }).model,
        gemini: provider({ "gemini-3.8-flash": new Error("quota") }).model,
      },
      routes: DEFAULT_ROUTES,
    });
    const error = await gateway.streamText(text("coach.free"), () => undefined).catch((e) => e);
    expect(error).toBeInstanceOf(AllModelsFailed);
    expect((error as AllModelsFailed).reasons).toEqual([
      { model: "claude-haiku-5-5", reason: "down" },
      { model: "gemini-3.8-flash", reason: "quota" },
    ]);
  });

  it("falls back on a null JSON value, and returns the last null if all fail", async () => {
    const anthropic = provider({ "claude-haiku-5-5": "refusal", "claude-sonnet-5-5": "ok" });
    const gateway = new AiGateway({
      providers: { anthropic: anthropic.model },
      routes: DEFAULT_ROUTES,
    });
    const ok = await gateway.generateJson(json("claude-haiku-5-5"));
    expect(ok.value).toEqual({ ok: true });

    const refusing = new AiGateway({
      providers: { anthropic: provider({ "claude-haiku-5-5": "refusal" }).model },
    });
    const none = await refusing.generateJson(json("claude-haiku-5-5"));
    expect(none).toEqual({ value: null, stopReason: "refusal" });
  });

  it("lets the guard refuse a call before it is made", async () => {
    const anthropic = provider({ "claude-haiku-5-5": "hi" });
    const gateway = new AiGateway({
      providers: { anthropic: anthropic.model },
      guard: () => {
        throw new Error("over budget");
      },
    });
    await expect(gateway.streamText(text("claude-haiku-5-5"), () => undefined)).rejects.toThrow(
      /over budget/,
    );
    expect(anthropic.calls).toEqual([]);
  });
});

describe("AiGateway metering", () => {
  it("logs route, attempt and cost for every call, including the failed ones", async () => {
    const records: GatewayUsageRecord[] = [];
    const gateway = new AiGateway({
      providers: {
        anthropic: provider({ "claude-opus-5-5": "refusal", "claude-sonnet-5-5": "ok" }).model,
      },
      routes: DEFAULT_ROUTES,
      log: (r) => records.push(r),
    });
    await gateway.streamText(text("claude-opus-5-5"), () => undefined);
    expect(records.map((r) => [r.route, r.model, r.attempt])).toEqual([
      ["claude-opus-5-5", "claude-opus-5-5", 1],
      ["claude-opus-5-5", "claude-sonnet-5-5", 2],
    ]);
    // Sonnet 5.5: 1,000 input at $2/M plus 100 output at $10/M.
    expect(records[1]?.costUsd).toBeCloseTo(0.003, 9);
  });

  it("does not charge Gemini's cached tokens twice", async () => {
    const records: GatewayUsageRecord[] = [];
    const gateway = new AiGateway({
      providers: {
        gemini: provider({ "gemini-3.8-flash": "ok" }, { cacheReadTokens: 400 }).model,
      },
      log: (r) => records.push(r),
    });
    await gateway.streamText(text("gemini-3.8-flash"), () => undefined);
    // 600 uncached at $0.75/M, 400 cached at $0.075/M, 100 output at $3.75/M.
    expect(records[0]?.costUsd).toBeCloseTo((600 * 0.75 + 400 * 0.075 + 100 * 3.75) / 1e6, 12);
  });

  it("prices an unknown model high, so it shows up", () => {
    expect(callCost("mystery", { inputTokens: 1e6, outputTokens: 0 })).toBe(5);
  });
});

describe("routes and set-up", () => {
  it("reads AI_ROUTES over the defaults", () => {
    const routes = routesFrom('{"coach.free":["gemini-3.8-flash","claude-haiku-5-5"]}');
    expect(routes["coach.free"]).toEqual(["gemini-3.8-flash", "claude-haiku-5-5"]);
    expect(routes.agent).toEqual(DEFAULT_ROUTES.agent);
    expect(routesFrom(undefined)).toBe(DEFAULT_ROUTES);
  });

  it("rejects bad AI_ROUTES at start-up", () => {
    expect(() => routesFrom("[1]")).toThrow(/JSON object/);
    expect(() => routesFrom('{"coach.free":["gpt-9"]}')).toThrow(/known model ids/);
    expect(() => routesFrom("{oops")).toThrow();
  });

  it("needs at least one provider key", () => {
    expect(() => createGateway({})).toThrow(/ANTHROPIC_API_KEY or GEMINI_API_KEY/);
    const { gateway, anthropic } = createGateway({ geminiKey: "test" });
    expect(anthropic).toBeNull();
    expect(gateway.chain("coach.free")).toEqual(["gemini-3.8-flash"]);
  });
});

describe("AiGateway circuit breaker and budget guard (issue #8)", () => {
  it("opens the breaker after repeated failures and skips to the fallback provider", async () => {
    const anthropic = provider({ "claude-haiku-5-5": new Error("overloaded") });
    const gemini = provider({ "gemini-3.8-flash": "from gemini" });
    let now = 0;
    const gateway = new AiGateway({
      providers: { anthropic: anthropic.model, gemini: gemini.model },
      routes: DEFAULT_ROUTES,
      breaker: { threshold: 2, cooldownMs: 60_000 },
      now: () => now,
    });
    await gateway.streamText(text("coach.free"), () => undefined);
    await gateway.streamText(text("coach.free"), () => undefined);
    expect(anthropic.calls).toHaveLength(2);
    // Breaker open: Claude is not tried again during the cooldown.
    const third = await gateway.streamText(text("coach.free"), () => undefined);
    expect(third.text).toBe("from gemini");
    expect(anthropic.calls).toHaveLength(2);
    // After the cooldown one trial call goes through again.
    now += 61_000;
    await gateway.streamText(text("coach.free"), () => undefined);
    expect(anthropic.calls).toHaveLength(3);
  });

  it("propagates a budget refusal without trying the fallback", async () => {
    const anthropic = provider({ "claude-haiku-5-5": "hi" });
    const gemini = provider({ "gemini-3.8-flash": "hi" });
    const { BudgetExceeded } = await import("../src/gateway");
    const gateway = new AiGateway({
      providers: { anthropic: anthropic.model, gemini: gemini.model },
      routes: DEFAULT_ROUTES,
      guard: () => {
        throw new BudgetExceeded("member");
      },
    });
    await expect(gateway.streamText(text("coach.free"), () => undefined)).rejects.toBeInstanceOf(
      BudgetExceeded,
    );
    expect(anthropic.calls).toEqual([]);
    expect(gemini.calls).toEqual([]);
  });

  it("chains the caller's usage logger so the harness budget counts", async () => {
    const seen: UsageRecord[] = [];
    const gateway = new AiGateway({
      providers: { anthropic: provider({ "claude-haiku-5-5": "hi" }).model },
    });
    await gateway.streamText(
      { ...text("claude-haiku-5-5"), onUsage: (r) => seen.push(r) },
      () => undefined,
    );
    expect(seen).toHaveLength(1);
    expect(seen[0]?.inputTokens).toBe(1000);
  });

  it("usage records never carry prompt or response content", async () => {
    const records: GatewayUsageRecord[] = [];
    const gateway = new AiGateway({
      providers: { anthropic: provider({ "claude-haiku-5-5": "secret reply text" }).model },
      log: (r) => records.push(r),
    });
    await gateway.streamText(
      {
        ...text("claude-haiku-5-5"),
        messages: [{ role: "user", content: "my private secret message" }],
      },
      () => undefined,
    );
    const logged = JSON.stringify(records);
    expect(logged).not.toContain("secret");
    expect(Object.keys(records[0] ?? {}).sort()).toEqual(
      [
        "attempt",
        "cacheReadTokens",
        "cacheWriteTokens",
        "costUsd",
        "inputTokens",
        "job",
        "model",
        "ms",
        "outputTokens",
        "route",
        "servedBy",
        "stopReason",
      ].sort(),
    );
  });
});

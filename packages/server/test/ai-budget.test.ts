import { BudgetExceeded, FakeModel, type LanguageModel } from "@sova/ai";
import { describe, expect, it } from "vitest";
import { budgetedModel } from "../src/ai-budget";
import type { Sql } from "../src/db";

/** A fake sql tag: answers budget status from a script, records usage writes. */
function fakeSql(status: string) {
  const writes: unknown[][] = [];
  const sql = (strings: TemplateStringsArray, ...values: unknown[]) => {
    const query = strings.join("?");
    if (query.includes("ai_budget_status")) return Promise.resolve([{ status }]);
    if (query.includes("ai_record_usage")) {
      writes.push(values);
      return Promise.resolve([]);
    }
    return Promise.resolve([]);
  };
  return { sql: sql as unknown as Sql, writes };
}

const reporting: LanguageModel = {
  async streamText(req, onText) {
    onText("hello");
    req.onUsage?.({
      job: req.job,
      model: req.model,
      servedBy: req.model,
      inputTokens: 1000,
      outputTokens: 100,
      cacheReadTokens: 0,
      cacheWriteTokens: 0,
      ms: 1,
      stopReason: "end_turn",
    });
    return { text: "hello", stopReason: "end_turn" };
  },
  async generateJson(req) {
    req.onUsage?.({
      job: req.job,
      model: req.model,
      servedBy: req.model,
      inputTokens: 500,
      outputTokens: 50,
      cacheReadTokens: 0,
      cacheWriteTokens: 0,
      ms: 1,
      stopReason: "end_turn",
    });
    return {
      value: req.schema.parse({ category: "none", severity: "none" }),
      stopReason: "end_turn",
    };
  },
};

const req = {
  job: "coach" as const,
  model: "claude-haiku-5-5",
  system: [],
  messages: [{ role: "user" as const, content: "hi" }],
  maxTokens: 100,
  effort: "low" as const,
};

describe("budgetedModel (issue #8 caps)", () => {
  it("refuses before the model call when the member cap is reached", async () => {
    const { sql } = fakeSql("member");
    const model = budgetedModel(new FakeModel(), sql, "member-1");
    await expect(model.streamText(req, () => undefined)).rejects.toBeInstanceOf(BudgetExceeded);
  });

  it("refuses when the global cap is reached, including safety", async () => {
    const { sql } = fakeSql("global");
    const model = budgetedModel(reporting, sql, "member-1");
    await expect(model.streamText(req, () => undefined)).rejects.toMatchObject({
      scope: "global",
    });
  });

  it("records tokens and cost after a call, with no content", async () => {
    const { sql, writes } = fakeSql("ok");
    const model = budgetedModel(reporting, sql, "member-1");
    await model.streamText(req, () => undefined);
    expect(writes).toHaveLength(1);
    const [member, tokens, microUsd] = writes[0] as [string, number, number];
    expect(member).toBe("member-1");
    expect(tokens).toBe(1100);
    expect(microUsd).toBeGreaterThan(0);
    expect(JSON.stringify(writes)).not.toContain("hi");
  });

  it("chains the caller's usage logger (harness budget)", async () => {
    const { sql } = fakeSql("ok");
    const seen: number[] = [];
    const model = budgetedModel(reporting, sql, "member-1");
    await model.streamText(
      { ...req, onUsage: (r) => seen.push(r.inputTokens + r.outputTokens) },
      () => undefined,
    );
    expect(seen).toEqual([1100]);
  });
});

import {
  BudgetExceeded,
  callCost,
  type JsonRequest,
  type LanguageModel,
  type TextRequest,
  type UsageRecord,
} from "@sova/ai";
import type { Sql } from "./db";

/**
 * DB-backed AI budget enforcement (issue #8, FR-AI-4): wraps the gateway model
 * for one member. Before each call it asks ops.ai_budget_status (per-member
 * daily token/spend caps + service-wide daily spend cap, Asia/Kolkata day);
 * after each call it records actual tokens/cost via ops.ai_record_usage.
 * Counters hold counts and cost only, never content.
 *
 * The safety classifier is exempt from the member cap (a member over budget
 * still gets a safety verdict; the deterministic crisis pre-check runs before
 * it anyway) but not from the global cap, where everything fails closed.
 * Recording failures never break a reply that already happened.
 */
export interface AiBudgetConfig {
  /** Tokens a member may use per day across coach/agent/mediator. 0 = off. */
  memberDailyTokens: number;
  /** US dollars a member may spend per day. 0 = off. */
  memberDailyUsd: number;
  /** US dollars the whole service may spend per day. 0 = off. */
  globalDailyUsd: number;
}

export const DEFAULT_AI_BUDGET: AiBudgetConfig = {
  memberDailyTokens: 200_000,
  memberDailyUsd: 1,
  globalDailyUsd: 50,
};

const micro = (usd: number) => Math.round(usd * 1_000_000);

export function budgetedModel(
  model: LanguageModel,
  sql: Sql,
  memberId: string | null,
  config: AiBudgetConfig = DEFAULT_AI_BUDGET,
): LanguageModel {
  const check = async (job: UsageRecord["job"]) => {
    const [row] = await sql<{ status: string }[]>`
      select ops.ai_budget_status(
        ${memberId}::uuid,
        ${job === "safety" ? 0 : config.memberDailyTokens}::bigint,
        ${job === "safety" ? 0 : micro(config.memberDailyUsd)}::bigint,
        ${micro(config.globalDailyUsd)}::bigint) as status`;
    if (row?.status === "member" || row?.status === "global") throw new BudgetExceeded(row.status);
  };

  const record = async (records: UsageRecord[]) => {
    for (const r of records) {
      const tokens = r.inputTokens + r.outputTokens;
      const cost = callCost(r.model, {
        inputTokens: Math.max(0, r.inputTokens - r.cacheReadTokens),
        outputTokens: r.outputTokens,
        cacheReadTokens: r.cacheReadTokens,
      });
      try {
        await sql`select ops.ai_record_usage(${memberId}::uuid, ${tokens}::bigint, ${micro(cost)}::bigint)`;
      } catch {
        // Accounting must not break a completed reply; the ai_call log remains.
      }
    }
  };

  const collect =
    (req: TextRequest | JsonRequest<unknown>, sink: UsageRecord[]) => (r: UsageRecord) => {
      sink.push(r);
      req.onUsage?.(r);
    };

  return {
    async streamText(req, onText) {
      await check(req.job);
      const sink: UsageRecord[] = [];
      try {
        return await model.streamText({ ...req, onUsage: collect(req, sink) }, onText);
      } finally {
        await record(sink);
      }
    },
    async generateJson(req) {
      await check(req.job);
      const sink: UsageRecord[] = [];
      try {
        return await model.generateJson({ ...req, onUsage: collect(req, sink) });
      } finally {
        await record(sink);
      }
    },
  };
}

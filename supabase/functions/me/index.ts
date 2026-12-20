// The `me` function: coach, check-ins, lessons, reflections, app state, the coach agent
// gateway and export, for one member.
import { createMeHandler } from "@sova/server";
import { coachSql, config, envelope, guarded, log, model, verify } from "../_shared/setup.ts";

const sql = coachSql();

Deno.serve(
  guarded(
    "me",
    sql,
    createMeHandler({
      sql,
      model,
      envelope,
      verify,
      log,
      dailyLimit: config.coachDailyLimit,
      aiBudget: {
        memberDailyTokens: config.aiMemberDailyTokens,
        memberDailyUsd: config.aiMemberDailyUsd,
        globalDailyUsd: config.aiGlobalDailyUsd,
      },
      planDailyLimit: config.coachPlanDailyLimit,
      agent: {
        dailyCalls: config.agentDailyCalls,
        cacheDays: config.agentCacheDays,
      },
    }),
  ),
);

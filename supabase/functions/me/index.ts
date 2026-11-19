// The `me` function: coach, check-ins, lessons, reflections, app state, the coach agent
// gateway and export, for one member.
import { createMeHandler } from "@surrender/server";
import { coachSql, config, envelope, log, model, verify } from "../_shared/setup.ts";

Deno.serve(
  createMeHandler({
    sql: coachSql(),
    model,
    envelope,
    verify,
    log,
    dailyLimit: config.coachDailyLimit,
    planDailyLimit: config.coachPlanDailyLimit,
    agent: {
      url: config.agentUrl,
      secret: config.agentSecret,
      dailyCalls: config.agentDailyCalls,
      cacheDays: config.agentCacheDays,
    },
  }),
);

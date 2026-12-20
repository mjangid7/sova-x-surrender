// The `us` function: a couple's shared space. Connects as mediator_service only, and is
// lint-blocked from importing anything private (05-security-and-privacy.md, layer 3).
import { createUsHandler, expoPush } from "@sova/server";
import { config, envelope, guarded, log, mediatorSql, model, verify } from "../_shared/setup.ts";

const sql = mediatorSql();

Deno.serve(
  guarded(
    "us",
    sql,
    createUsHandler({
      sql,
      model,
      envelope,
      verify,
      sendPush: expoPush(config.expoAccessToken),
      log,
      siteUrl: config.siteUrl,
      aiBudget: {
        memberDailyTokens: config.aiMemberDailyTokens,
        memberDailyUsd: config.aiMemberDailyUsd,
        globalDailyUsd: config.aiGlobalDailyUsd,
      },
    }),
  ),
);

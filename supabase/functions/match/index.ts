// The `match` function (Release 3): verification, weekly suggestions, guided conversations,
// family sharing, report and block. Off until MATCH_ENABLED=true. Connects as match_service.
import { createMatchHandler, devVerification, expoPush } from "@surrender/server";
import { config, envelope, guarded, log, matchSql, model, verify } from "../_shared/setup.ts";

const sql = matchSql();

Deno.serve(
  guarded(
    "match",
    sql,
    createMatchHandler({
      sql,
      model,
      envelope,
      verify,
      sendPush: expoPush(config.expoAccessToken),
      log,
      // Replaced by the licensed ID provider's adapter once that agreement exists.
      provider: devVerification,
      enabled: config.matchEnabled,
      devVerification: config.environment === "local",
      environment: config.environment,
      siteUrl: config.siteUrl,
    }),
  ),
);

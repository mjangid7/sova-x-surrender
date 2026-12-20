// The `jobs` function: memory, reminders and monthly reflections, called by pg_cron.
import { createJobsHandler, expoPush } from "@surrender/server";
import { batch, coachSql, config, envelope, log, model } from "../_shared/setup.ts";

Deno.serve(
  createJobsHandler({
    sql: coachSql(),
    model,
    batch,
    envelope,
    sendPush: expoPush(config.expoAccessToken),
    log,
    secret: config.jobSecret,
    matchEnabled: config.matchEnabled,
  }),
);

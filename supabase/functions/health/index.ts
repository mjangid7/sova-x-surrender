// The `health` function: unauthenticated readiness for uptime checks and the
// deploy workflow (issue #10). Importing _shared/setup.ts runs the production
// config validation, so a 200 also proves the function booted with its secrets.
import { createHealthHandler } from "@sova/server";
import { coachSql, config, log } from "../_shared/setup.ts";

const sql = coachSql();

Deno.serve(
  createHealthHandler({
    environment: config.environment,
    ping: () => sql`select 1`,
    log,
  }),
);

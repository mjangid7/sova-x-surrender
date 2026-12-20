// Shared start-up for the server functions. The logic lives in packages/server, which is
// tested on Node; these files only read the environment and connect.
import postgres from "postgres";
import {
  consoleLogger,
  createEnvelope,
  createModel,
  guard,
  loadConfig,
  postgresIdempotency,
  postgresLimiter,
  reportingLogger,
  type Sql,
  supabaseVerifier,
} from "@surrender/server";
import { startCrashReporting } from "./sentry.ts";

export const config = loadConfig((name) => Deno.env.get(name));
const report = startCrashReporting(config.sentryDsn, config.environment);
export const log = report ? reportingLogger(consoleLogger, report) : consoleLogger;
export const verify = supabaseVerifier({
  supabaseUrl: config.supabaseUrl,
  jwtSecret: config.jwtSecret,
});
export const envelope = await createEnvelope(config.messageKeys);
export const { model, batch } = createModel(config, log);

/** coach_service: core and private only. Transaction pooler, so no prepared statements. */
export const coachSql = () => postgres(config.coachDbUrl, { prepare: false, max: 3 });

/** mediator_service: core names and the shared schema only, never private. */
export const mediatorSql = () => postgres(config.mediatorDbUrl, { prepare: false, max: 3 });

/** match_service: names, expectations of its own member, and the match schema only. */
export const matchSql = () => postgres(config.matchDbUrl, { prepare: false, max: 3 });

/** Wraps a member-facing handler in the shared checks: allowed websites, size and rate. */
export const guarded = (name: string, sql: Sql, handler: (request: Request) => Promise<Response>) =>
  guard(handler, {
    name,
    allowedOrigins: config.allowedOrigins,
    maxBodyBytes: config.maxBodyBytes,
    perLoginPerMinute: config.perLoginPerMinute,
    perAddressPerMinute: config.perAddressPerMinute,
    limiter: postgresLimiter(sql),
    idempotency: { store: postgresIdempotency(sql), envelope },
    log,
  });

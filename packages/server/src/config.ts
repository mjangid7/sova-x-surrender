import { claudeFromKey, FakeModel, type BatchRunner, type LanguageModel } from "@surrender/ai";
import type { Logger } from "./log";
import { usageLogger } from "./log";

export type Env = (name: string) => string | undefined;

/**
 * Server configuration from environment variables. Every account-dependent setting has a
 * local default so the functions run without keys; production refuses to start without them.
 */
export function loadConfig(env: Env) {
  const production = env("SURRENDER_ENV") === "production";
  const required = (name: string, fallback: string) => {
    const value = env(name);
    if (value) return value;
    if (production) throw new Error(`${name} is required in production`);
    return fallback;
  };
  return {
    production,
    supabaseUrl: required("SUPABASE_URL", "http://127.0.0.1:54321"),
    /** Only for projects still on the legacy shared JWT secret. */
    jwtSecret: env("SUPABASE_JWT_SECRET") || undefined,
    /** Postgres URL that logs in as coach_service. */
    coachDbUrl: required(
      "COACH_DB_URL",
      "postgresql://coach_service:local-only@127.0.0.1:54322/postgres",
    ),
    /** Supabase provides this to every function: it is used only by account deletion. */
    serviceDbUrl: required(
      "SUPABASE_DB_URL",
      "postgresql://postgres:postgres@127.0.0.1:54322/postgres",
    ),
    serviceRoleKey: required("SUPABASE_SERVICE_ROLE_KEY", ""),
    /** "id:base64url-32-bytes", comma-separated, newest first. */
    messageKeys: required("MESSAGE_KEYS", "local:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA"),
    anthropicKey: env("ANTHROPIC_API_KEY") || undefined,
    coachDailyLimit: Number(env("COACH_DAILY_LIMIT") || 20),
    jobSecret: required("JOB_SECRET", "local-job-secret"),
    expoAccessToken: env("EXPO_ACCESS_TOKEN") || undefined,
  };
}
export type Config = ReturnType<typeof loadConfig>;

/** Claude when a key is set; otherwise a scripted model so local development needs no key. */
export function createModel(
  config: Config,
  log: Logger,
): { model: LanguageModel; batch: BatchRunner } {
  if (config.anthropicKey) return claudeFromKey(config.anthropicKey, usageLogger(log));
  if (config.production) throw new Error("ANTHROPIC_API_KEY is required in production");
  return {
    model: new FakeModel(
      () =>
        "(Local development: no Claude key is set.) That sounds important. What happened, in your own words?",
      (request) =>
        request.job === "safety"
          ? { category: "none", severity: "none" }
          : { add: [], kept: [], stage: null, summary: "" },
    ),
    batch: {
      submit: async () => "local",
      collect: async () => new Map(),
    },
  };
}

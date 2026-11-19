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
    /** Postgres URL that logs in as mediator_service. */
    mediatorDbUrl: required(
      "MEDIATOR_DB_URL",
      "postgresql://mediator_service:local-only@127.0.0.1:54322/postgres",
    ),
    /** Postgres URL that logs in as match_service. */
    matchDbUrl: required(
      "MATCH_DB_URL",
      "postgresql://match_service:local-only@127.0.0.1:54322/postgres",
    ),
    /** Match stays off until Gate 3. Set to "true" to turn it on. */
    matchEnabled: env("MATCH_ENABLED") === "true",
    /** The ID provider's webhook secret. Without a provider, development checks only. */
    verificationSecret: env("VERIFICATION_WEBHOOK_SECRET") || undefined,
    /** Supabase provides this to every function: used only by account deletion and billing. */
    serviceDbUrl: required(
      "SUPABASE_DB_URL",
      "postgresql://postgres:postgres@127.0.0.1:54322/postgres",
    ),
    serviceRoleKey: required("SUPABASE_SERVICE_ROLE_KEY", ""),
    /** "id:base64url-32-bytes", comma-separated, newest first. */
    messageKeys: required("MESSAGE_KEYS", "local:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA"),
    anthropicKey: env("ANTHROPIC_API_KEY") || undefined,
    coachDailyLimit: Number(env("COACH_DAILY_LIMIT") || 20),
    /** The higher limit for both partners on the couple plan (docs/02-business-model.md). */
    coachPlanDailyLimit: Number(env("COACH_PLAN_DAILY_LIMIT") || 60),
    /** The website, for partner invitation links. */
    siteUrl: required("SITE_URL", "http://localhost:3000"),
    /** The Authorization header value set on the RevenueCat webhook. */
    billingSecret: required("BILLING_WEBHOOK_SECRET", "local-billing-secret"),
    jobSecret: required("JOB_SECRET", "local-job-secret"),
    expoAccessToken: env("EXPO_ACCESS_TOKEN") || undefined,
    /** The coach agent service (packages/ai harness). Unset: the app uses its on-device rules. */
    agentUrl: env("AGENT_URL") || undefined,
    /** Shared secret the agent service checks on every call. Required with AGENT_URL in production. */
    agentSecret:
      env("AGENT_URL") && production
        ? required("AGENT_SECRET", "")
        : env("AGENT_SECRET") || undefined,
    agentDailyCalls: Number(env("AGENT_DAILY_CALLS") || 40),
    agentCacheDays: Number(env("AGENT_CACHE_DAYS") || 30),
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
          : request.job === "agreement"
            ? {
                agreed: true,
                title: "Our agreement (local development)",
                body: "Written without a Claude key, to try the flow.",
                reviewInDays: 14,
              }
            : { add: [], kept: [], stage: null, summary: "" },
    ),
    batch: {
      submit: async () => "local",
      collect: async () => new Map(),
    },
  };
}

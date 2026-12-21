import {
  AnthropicBatchRunner,
  createGateway,
  FakeModel,
  routesFrom,
  type BatchRunner,
  type LanguageModel,
  type ThinkingLevel,
} from "@sova/ai";
import { FREE_LIMITS, PAID_LIMITS } from "@sova/shared";
import type { Logger } from "./log";

export type Env = (name: string) => string | undefined;

/**
 * Server configuration from environment variables. Every account-dependent setting has a
 * local default so the functions run without keys; staging and production (SOVA_ENV,
 * set by the deploy workflow) refuse to start without them, so a deployed function never
 * runs on the local keys.
 */
export function loadConfig(env: Env) {
  // SURRENDER_ENV is the pre-rebrand name, accepted until deployed secrets are renamed.
  const environment = (env("SOVA_ENV") || env("SURRENDER_ENV") || "local") as
    "local" | "staging" | "production";
  if (!["local", "staging", "production"].includes(environment))
    throw new Error(`SOVA_ENV must be local, staging or production, not "${environment}"`);
  const production = environment === "production";
  const deployed = environment !== "local";
  const required = (name: string, fallback: string) => {
    const value = env(name);
    if (value) return value;
    if (deployed) throw new Error(`${name} is required in ${environment}`);
    return fallback;
  };
  // Issue #10: a deployed function must fail closed on malformed values too, not
  // only missing ones. A NaN cap or limit would silently disable the guard it
  // configures, and a short secret or plain-http URL is a misconfiguration, not
  // a choice.
  const num = (name: string, fallback: number, min = 0) => {
    const raw = env(name);
    if (!raw) return fallback;
    const value = Number(raw);
    if (!Number.isFinite(value) || value < min)
      throw new Error(`${name} must be a number >= ${min}, not "${raw}"`);
    return value;
  };
  const requiredHttps = (name: string, fallback: string) => {
    const value = required(name, fallback);
    if (deployed && !value.startsWith("https://"))
      throw new Error(`${name} must be an https URL in ${environment}`);
    return value;
  };
  const requiredSecret = (name: string, fallback: string) => {
    const value = required(name, fallback);
    if (deployed && value.length < 16)
      throw new Error(`${name} must be at least 16 characters in ${environment}`);
    return value;
  };
  if (production && env("MATCH_ENABLED") === "true" && !env("VERIFICATION_WEBHOOK_SECRET"))
    throw new Error("VERIFICATION_WEBHOOK_SECRET is required in production with MATCH_ENABLED");
  return {
    environment,
    production,
    deployed,
    supabaseUrl: requiredHttps("SUPABASE_URL", "http://127.0.0.1:54321"),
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
    /**
     * Match environment kill-switch. Match also needs the match_enabled
     * feature flag on in core.feature_flags (issue #9); Us and the paywall
     * are flag-only (us_enabled / paywall_enabled, default off).
     */
    matchEnabled: env("MATCH_ENABLED") === "true",
    /** The ID provider's webhook secret. Without a provider, development checks only. */
    verificationSecret: env("VERIFICATION_WEBHOOK_SECRET") || undefined,
    /** Supabase provides this to every function: used only by account deletion and billing. */
    serviceDbUrl: required(
      "SUPABASE_DB_URL",
      "postgresql://postgres:postgres@127.0.0.1:54322/postgres",
    ),
    serviceRoleKey: required("SUPABASE_SERVICE_ROLE_KEY", ""),
    /** Anon key the auth function presents to Supabase Auth for OTP send/verify. */
    anonKey: required("SUPABASE_ANON_KEY", "local-anon-key"),
    /** Pepper for OTP phone/device hashes, so the attempt table cannot be reversed. */
    otpHashPepper: requiredSecret("OTP_HASH_PEPPER", "local-only-pepper"),
    /** "id:base64url-32-bytes", comma-separated, newest first. */
    messageKeys: required("MESSAGE_KEYS", "local:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA"),
    anthropicKey: env("ANTHROPIC_API_KEY") || undefined,
    /** Gemini, for the free coach's fallback and any route that names a Gemini model. */
    geminiKey: env("GEMINI_API_KEY") || undefined,
    geminiThinking: (env("GEMINI_THINKING") || undefined) as ThinkingLevel | undefined,
    /** JSON object of route to model list, over the gateway's defaults. Checked at start-up. */
    aiRoutes: routesFrom(env("AI_ROUTES")),
    /** Free members' coach messages a day (FREE_LIMITS in @sova/shared). */
    coachDailyLimit: num("COACH_DAILY_LIMIT", FREE_LIMITS.coachMessagesPerDay, 1),
    /** The higher limit on Plus / the couple plan (PAID_LIMITS in @sova/shared). */
    coachPlanDailyLimit: num("COACH_PLAN_DAILY_LIMIT", PAID_LIMITS.coachMessagesPerDay, 1),
    /** The website, for partner invitation links. */
    siteUrl: requiredHttps("SITE_URL", "http://localhost:3000"),
    /** The Authorization header value set on the RevenueCat webhook. */
    billingSecret: requiredSecret("BILLING_WEBHOOK_SECRET", "local-billing-secret"),
    jobSecret: requiredSecret("JOB_SECRET", "local-job-secret"),
    expoAccessToken: env("EXPO_ACCESS_TOKEN") || undefined,
    /**
     * Website origins allowed to call the functions from a browser, comma-separated. The
     * website (SITE_URL) is always allowed; locally, the Expo web dev server is too.
     */
    allowedOrigins: [
      ...new Set([
        new URL(requiredHttps("SITE_URL", "http://localhost:3000")).origin,
        ...(env("ALLOWED_ORIGINS") ?? "")
          .split(",")
          .map((o) => o.trim())
          .filter(Boolean),
        ...(deployed ? [] : ["http://localhost:8081", "http://localhost:3000"]),
      ]),
    ],
    /** Largest request body in bytes: room for the 256 KB app state document and its wrapping. */
    maxBodyBytes: num("MAX_BODY_BYTES", 327_680, 1024),
    /** Requests a minute for one login, and from one network address. */
    perLoginPerMinute: num("RATE_LIMIT_PER_LOGIN", 120, 1),
    perAddressPerMinute: num("RATE_LIMIT_PER_ADDRESS", 1200, 1),
    /** Crash reporting: the Sentry DSN of the "server" project. Unset sends nothing. */
    sentryDsn: env("SENTRY_DSN") || undefined,
    /** Coach agent calls a member may make per day (in-process harness, PR E). */
    agentDailyCalls: num("AGENT_DAILY_CALLS", 40, 1),
    /** AI gateway caps (issue #8): per-member daily tokens/USD, service daily USD. 0 = off. */
    aiMemberDailyTokens: num("AI_MEMBER_DAILY_TOKENS", 200_000),
    aiMemberDailyUsd: num("AI_MEMBER_DAILY_USD", 1),
    aiGlobalDailyUsd: num("AI_GLOBAL_DAILY_USD", 50),
    /** Per-call gateway timeout. */
    aiTimeoutMs: num("AI_TIMEOUT_MS", 60_000, 1000),
    agentCacheDays: num("AGENT_CACHE_DAYS", 30),
  };
}
export type Config = ReturnType<typeof loadConfig>;

/**
 * The AI gateway (Claude and Gemini, with fallbacks) when a key is set; otherwise a scripted
 * model so local development needs no key. Production needs the Claude key: the safety check
 * and the overnight batch stay on Claude.
 */
export function createModel(
  config: Config,
  log: Logger,
): { model: LanguageModel; batch: BatchRunner } {
  if (config.deployed && !config.anthropicKey)
    throw new Error(`ANTHROPIC_API_KEY is required in ${config.environment}`);
  if (config.anthropicKey || config.geminiKey) {
    const { gateway, anthropic } = createGateway(
      {
        anthropicKey: config.anthropicKey,
        geminiKey: config.geminiKey,
        geminiThinking: config.geminiThinking,
        routes: config.aiRoutes,
      },
      {
        timeoutMs: config.aiTimeoutMs,
        log: (record) => log("ai_call", { ...record }),
        onFallback: (event) => log("ai_fallback", { ...event }),
      },
    );
    return { model: gateway, batch: anthropic ? new AnthropicBatchRunner(anthropic) : localBatch };
  }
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
    batch: localBatch,
  };
}

const localBatch: BatchRunner = {
  submit: async () => "local",
  collect: async () => new Map(),
};

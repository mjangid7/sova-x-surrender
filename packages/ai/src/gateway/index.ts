import Anthropic from "@anthropic-ai/sdk";
import { AnthropicModel } from "../anthropic";
import { GeminiModel, type ThinkingLevel } from "./gemini";
import { AiGateway, type GatewayOptions, type Providers, type Routes } from "./gateway";
import { isModelId } from "./registry";

export * from "./gateway";
export * from "./gemini";
export * from "./registry";

/**
 * The routes the app uses, each an ordered fallback chain. A route can also be named after
 * a model, which gives callers that ask for that model its fallbacks.
 *
 * - `coach.free`: free members' coach. Claude Haiku 5.5 (decided 2026-11-29), with
 *   Gemini 3.8 Flash if Claude is unavailable.
 * - `claude-opus-5-5`: today's coach and mediator model, falling back to Sonnet 5.5. The
 *   paid model is chosen after the evaluation, then set here.
 * - `claude-haiku-5-5`: the safety check and memory updates. Safety stays on Claude, so its
 *   fallback is another Claude model, not another provider.
 * - `agent`: the coach agent's questions, stories and replies, Gemini first.
 *
 * Override any of them without a release with the AI_ROUTES environment variable, a JSON
 * object of route to model list.
 */
export const DEFAULT_ROUTES: Routes = {
  "coach.free": ["claude-haiku-5-5", "gemini-3.8-flash"],
  "claude-opus-5-5": ["claude-opus-5-5", "claude-sonnet-5-5"],
  "claude-haiku-5-5": ["claude-haiku-5-5", "claude-sonnet-5-5"],
  agent: ["gemini-3.5-flash-lite", "gemini-3.8-flash", "claude-haiku-5-5"],
};

/** Reads AI_ROUTES (JSON) over the defaults. Bad JSON or unknown models fail at start-up. */
export function routesFrom(raw: string | undefined, base: Routes = DEFAULT_ROUTES): Routes {
  if (!raw?.trim()) return base;
  const parsed = JSON.parse(raw) as unknown;
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed))
    throw new Error("AI_ROUTES must be a JSON object of route to model list");
  const out: Routes = { ...base };
  for (const [route, chain] of Object.entries(parsed)) {
    if (!Array.isArray(chain) || !chain.every((m) => typeof m === "string" && isModelId(m)))
      throw new Error(`AI_ROUTES["${route}"] must be a list of known model ids`);
    out[route] = chain as string[];
  }
  return out;
}

export interface GatewayKeys {
  anthropicKey?: string | undefined;
  geminiKey?: string | undefined;
  geminiThinking?: ThinkingLevel | undefined;
  /** A Google Cloud project: use Agent Platform (Vertex) instead of the Developer API. */
  geminiProject?: string | undefined;
  geminiLocation?: string | undefined;
  routes?: Routes | undefined;
}

/** The gateway with whichever providers have keys. Throws if none has. */
export function createGateway(
  keys: GatewayKeys,
  options: Omit<GatewayOptions, "providers" | "routes"> = {},
): { gateway: AiGateway; anthropic: Anthropic | null } {
  const providers: Providers = {};
  const anthropic = keys.anthropicKey ? new Anthropic({ apiKey: keys.anthropicKey }) : null;
  if (anthropic) providers.anthropic = new AnthropicModel(anthropic);
  if (keys.geminiKey)
    providers.gemini = new GeminiModel(keys.geminiKey, undefined, fetch, {
      thinking: keys.geminiThinking,
      project: keys.geminiProject,
      location: keys.geminiLocation,
    });
  if (!providers.anthropic && !providers.gemini)
    throw new Error("Set ANTHROPIC_API_KEY or GEMINI_API_KEY to use the AI gateway");
  return {
    gateway: new AiGateway({ ...options, providers, routes: keys.routes ?? DEFAULT_ROUTES }),
    anthropic,
  };
}

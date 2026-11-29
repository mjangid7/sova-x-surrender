/**
 * Every model the app may call, with its provider and price. The gateway routes on this
 * table, so adding a model or a provider is a change here and in one adapter, never in
 * the coach, mediator or harness.
 *
 * Prices are US dollars per million tokens, from the providers' published rates
 * (Anthropic's API rates; Google's Gemini API pricing page, checked 2026-11-29).
 * Gemini 3.8 Flash was not on Google's page when checked: its figures are a
 * third-party introductory price until 31 December 2026, so check them before relying on them.
 */

export type Provider = "anthropic" | "gemini";

export interface ModelInfo {
  provider: Provider;
  /** US dollars per million tokens. Thinking tokens are billed as output. */
  price: { input: number; output: number; cacheRead: number };
  /** A short label for reports and dashboards. */
  label: string;
}

export const MODEL_REGISTRY = {
  "claude-opus-5-5": {
    provider: "anthropic",
    price: { input: 4, output: 20, cacheRead: 0.2 },
    label: "Claude Opus 5.5",
  },
  "claude-sonnet-5-5": {
    provider: "anthropic",
    price: { input: 2, output: 10, cacheRead: 0.1 },
    label: "Claude Sonnet 5.5",
  },
  "claude-haiku-5-5": {
    provider: "anthropic",
    price: { input: 0.1, output: 0.5, cacheRead: 0.01 },
    label: "Claude Haiku 5.5",
  },
  "gemini-3.8-flash": {
    provider: "gemini",
    price: { input: 0.75, output: 3.75, cacheRead: 0.075 },
    label: "Gemini 3.8 Flash",
  },
  "gemini-3.5-flash": {
    provider: "gemini",
    price: { input: 1.5, output: 9, cacheRead: 0.15 },
    label: "Gemini 3.5 Flash",
  },
  "gemini-3.5-flash-lite": {
    provider: "gemini",
    price: { input: 0.3, output: 2.5, cacheRead: 0.03 },
    label: "Gemini 3.5 Flash-Lite",
  },
  "gemini-2.5-flash-lite": {
    provider: "gemini",
    price: { input: 0.1, output: 0.4, cacheRead: 0.01 },
    label: "Gemini 2.5 Flash-Lite",
  },
} as const satisfies Record<string, ModelInfo>;

export type ModelId = keyof typeof MODEL_REGISTRY;

export function isModelId(id: string): id is ModelId {
  return Object.hasOwn(MODEL_REGISTRY, id);
}

export function modelInfo(id: string): ModelInfo | null {
  return isModelId(id) ? MODEL_REGISTRY[id] : null;
}

/** The provider for a model id, or null for an id the registry doesn't know. */
export function providerOf(id: string): Provider | null {
  return modelInfo(id)?.provider ?? null;
}

/**
 * The cost of one call in US dollars. `inputTokens` excludes cached reads, as both
 * providers report them; an unknown model is priced high on purpose, so it shows up.
 */
export function callCost(
  id: string,
  usage: { inputTokens: number; outputTokens: number; cacheReadTokens?: number },
): number {
  const p = modelInfo(id)?.price ?? { input: 5, output: 25, cacheRead: 0.5 };
  return (
    (usage.inputTokens * p.input +
      usage.outputTokens * p.output +
      (usage.cacheReadTokens ?? 0) * p.cacheRead) /
    1_000_000
  );
}

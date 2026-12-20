import { z } from "zod";
import type { JsonRequest, LanguageModel, StopReason, TextRequest, UsageLogger } from "../llm";
import { MODEL_REGISTRY } from "../gateway/registry";

/**
 * Google Gemini over plain HTTPS (no SDK, so nothing heavy to install). Meets the same
 * `LanguageModel` contract as the Claude adapter, so the harness can use either.
 *
 * Defaults to Gemini 3.5 Flash-Lite (the founder's choice): the low-cost model, with thinking
 * kept LOW so little is spent on it. Set GEMINI_MODEL and GEMINI_THINKING to change either.
 *
 * Two endpoints, both with an API key in a header (never in the URL):
 * - the Gemini Developer API (default), and
 * - Google Cloud's Agent Platform (Vertex), when GEMINI_PROJECT is set.
 *
 * Gemini 3.x models get a thinking level instead of a temperature.
 */

export const GEMINI_MODELS = {
  /** Default: Gemini 3.5 Flash-Lite, thinking LOW. */
  lite: "gemini-3.5-flash-lite",
  /** Cheapest option if volume grows. */
  liteOld: "gemini-2.5-flash-lite",
  /** A stronger option, at about two and a half times the price. */
  flash: "gemini-3.8-flash",
} as const;

export type ThinkingLevel = "LOW" | "MEDIUM" | "HIGH";

export interface GeminiOptions {
  /** LOW keeps thinking (billed as output) small. Default LOW. */
  thinking?: ThinkingLevel | undefined;
  /** A Google Cloud project: use the Agent Platform endpoint instead of the Developer API. */
  project?: string | undefined;
  location?: string | undefined;
}

const DEVELOPER = "https://generativelanguage.googleapis.com/v1beta/models";

interface GeminiResponse {
  candidates?: { content?: { parts?: { text?: string }[] }; finishReason?: string }[];
  usageMetadata?: {
    promptTokenCount?: number;
    candidatesTokenCount?: number;
    thoughtsTokenCount?: number;
    cachedContentTokenCount?: number;
  };
  promptFeedback?: { blockReason?: string };
}

const stopOf = (r: GeminiResponse): StopReason => {
  if (r.promptFeedback?.blockReason) return "refusal";
  const f = r.candidates?.[0]?.finishReason;
  return f === "STOP"
    ? "end_turn"
    : f === "MAX_TOKENS"
      ? "max_tokens"
      : f === "SAFETY"
        ? "refusal"
        : "other";
};

const textOf = (r: GeminiResponse) =>
  (r.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? "").join("");

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}

export class GeminiModel implements LanguageModel {
  constructor(
    private readonly apiKey: string,
    private readonly log: UsageLogger = () => undefined,
    private readonly fetcher: typeof fetch = fetch,
    private readonly options: GeminiOptions = {},
  ) {}

  private url(model: string) {
    const { project, location = "global" } = this.options;
    return project
      ? `https://aiplatform.googleapis.com/v1/projects/${project}/locations/${location}/publishers/google/models/${model}:generateContent`
      : `${DEVELOPER}/${model}:generateContent`;
  }

  private body(request: TextRequest | JsonRequest<unknown>, json?: object) {
    return {
      systemInstruction: { parts: [{ text: request.system.map((b) => b.text).join("\n\n") }] },
      contents: request.messages.map((m) => ({
        role: m.role === "assistant" ? "model" : "user",
        parts: [{ text: m.content }],
      })),
      generationConfig: {
        maxOutputTokens: request.maxTokens,
        ...(request.model.startsWith("gemini-3")
          ? { thinkingConfig: { thinkingLevel: this.options.thinking ?? "LOW" } }
          : { temperature: 0.7 }),
        ...(json ? { responseMimeType: "application/json", responseJsonSchema: json } : {}),
      },
    };
  }

  private async call(
    model: string,
    body: object,
    request: TextRequest | JsonRequest<unknown>,
  ): Promise<GeminiResponse> {
    const started = Date.now();
    const res = await this.fetcher(this.url(model), {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": this.apiKey },
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error(`Gemini ${res.status}: ${(await res.text()).slice(0, 300)}`);
    const data = (await res.json()) as GeminiResponse;
    const u = data.usageMetadata ?? {};
    const record = {
      job: request.job,
      model,
      servedBy: "gemini",
      inputTokens: u.promptTokenCount ?? 0,
      // Thinking is billed as output, so it counts toward cost and the budget.
      outputTokens: (u.candidatesTokenCount ?? 0) + (u.thoughtsTokenCount ?? 0),
      cacheReadTokens: u.cachedContentTokenCount ?? 0,
      cacheWriteTokens: 0,
      ms: Date.now() - started,
      stopReason: stopOf(data),
    };
    this.log(record);
    request.onUsage?.(record);
    return data;
  }

  async streamText(request: TextRequest, onText: (delta: string) => void) {
    // Replies are short, so one call and one delta keeps this simple and cheap.
    const data = await this.call(request.model, this.body(request), request);
    const text = textOf(data);
    if (text) onText(text);
    return { text, stopReason: stopOf(data) };
  }

  async generateJson<T>(request: JsonRequest<T>) {
    const schema = z.toJSONSchema(request.schema) as Record<string, unknown>;
    delete schema.$schema;
    let data: GeminiResponse;
    try {
      data = await this.call(
        request.model,
        this.body(request, schema),
        request as JsonRequest<unknown>,
      );
    } catch (e) {
      if (!String(e).includes("Gemini 400")) throw e;
      // Some schema features or settings are refused by some models; plain JSON still works.
      const body = this.body(request) as { generationConfig: Record<string, unknown> };
      delete body.generationConfig.thinkingConfig;
      body.generationConfig.responseMimeType = "application/json";
      data = await this.call(request.model, body, request as JsonRequest<unknown>);
    }
    const parsed = request.schema.safeParse(parseJson(textOf(data)));
    return { value: parsed.success ? parsed.data : null, stopReason: stopOf(data) };
  }
}

/**
 * US dollars per million tokens, for the cost log. Third-party figures, to check against
 * Google's pricing page. Gemini 3.8 Flash is at an introductory price until 31 December 2026
 * ($0.75 / $3.75), then $1.50 / $7.50. Thinking tokens are billed as output.
 */
export const PRICES: Record<string, { input: number; output: number }> = {
  ...Object.fromEntries(
    Object.entries(MODEL_REGISTRY)
      .filter(([, m]) => m.provider === "gemini")
      .map(([id, m]) => [id, { input: m.price.input, output: m.price.output }]),
  ),
  rules: { input: 0, output: 0 },
};

/** The cost of one call in US dollars, from the gateway's model registry. */
export function costOf(model: string, inputTokens: number, outputTokens: number): number {
  const p = PRICES[model] ?? { input: 1, output: 5 };
  return (inputTokens * p.input + outputTokens * p.output) / 1_000_000;
}

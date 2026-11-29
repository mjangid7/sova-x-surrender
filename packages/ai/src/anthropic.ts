import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import type { BatchRunner } from "./reflection";
import type {
  JsonRequest,
  LanguageModel,
  StopReason,
  SystemBlock,
  TextRequest,
  UsageLogger,
} from "./llm";

const FALLBACK_BETA = "server-side-fallback-2026-07-01";

function system(blocks: SystemBlock[]): Anthropic.Beta.BetaTextBlockParam[] {
  return blocks.map((b) =>
    b.cache
      ? { type: "text", text: b.text, cache_control: { type: "ephemeral" } }
      : { type: "text", text: b.text },
  );
}

function stopReason(reason: string | null | undefined): StopReason {
  return reason === "end_turn" || reason === "max_tokens" || reason === "refusal"
    ? reason
    : "other";
}

/** Models that support the server-side refusal fallback. */
const supportsFallback = (model: string) =>
  ["claude-opus-5-5", "claude-sonnet-5-5", "claude-fable-5-2"].includes(model);

/**
 * Claude through the official SDK. Conversations stream with explicit low effort,
 * and a refused conversation is retried on another model by the server-side
 * fallback, so a refusal rarely reaches the member. The SDK retries rate limits
 * and overloads on its own.
 */
export class AnthropicModel implements LanguageModel {
  constructor(
    private readonly client: Anthropic = new Anthropic(),
    private readonly log: UsageLogger = () => undefined,
  ) {}

  async streamText(request: TextRequest, onText: (delta: string) => void) {
    const started = Date.now();
    const fallback = supportsFallback(request.model);
    const stream = this.client.beta.messages.stream({
      model: request.model,
      max_tokens: request.maxTokens,
      system: system(request.system),
      messages: request.messages,
      output_config: { effort: request.effort },
      ...(fallback ? { betas: [FALLBACK_BETA], fallbacks: "default" as const } : {}),
    });
    stream.on("text", (delta) => onText(delta));
    const message = await stream.finalMessage();
    const reason = stopReason(message.stop_reason);
    this.record(request, message, reason, started);
    const text = message.content
      .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text")
      .map((b) => b.text)
      .join("");
    return { text: reason === "refusal" ? "" : text, stopReason: reason };
  }

  async generateJson<T>(request: JsonRequest<T>) {
    const started = Date.now();
    const message = await this.client.beta.messages.parse({
      model: request.model,
      max_tokens: request.maxTokens,
      system: system(request.system),
      messages: request.messages,
      output_config: {
        format: zodOutputFormat(request.schema as never),
        ...(request.effort ? { effort: request.effort } : {}),
      },
    });
    const reason = stopReason(message.stop_reason);
    this.record(request, message, reason, started);
    if (reason !== "end_turn") return { value: null, stopReason: reason };
    const parsed = request.schema.safeParse(message.parsed_output);
    return { value: parsed.success ? parsed.data : null, stopReason: reason };
  }

  private record(
    request: TextRequest | JsonRequest<unknown>,
    message: Anthropic.Beta.BetaMessage,
    reason: StopReason,
    started: number,
  ) {
    const record = {
      job: request.job,
      model: request.model,
      servedBy: message.model,
      inputTokens: message.usage.input_tokens,
      outputTokens: message.usage.output_tokens,
      cacheReadTokens: message.usage.cache_read_input_tokens ?? 0,
      cacheWriteTokens: message.usage.cache_creation_input_tokens ?? 0,
      ms: Date.now() - started,
      stopReason: reason,
    };
    this.log(record);
    request.onUsage?.(record);
  }
}

/** The Message Batches interface, for the monthly reflections. */
export class AnthropicBatchRunner implements BatchRunner {
  constructor(private readonly client: Anthropic = new Anthropic()) {}

  async submit(requests: { id: string; request: TextRequest }[]) {
    const batch = await this.client.messages.batches.create({
      requests: requests.map(({ id, request }) => ({
        custom_id: id,
        params: {
          model: request.model,
          max_tokens: request.maxTokens,
          system: system(request.system) as Anthropic.TextBlockParam[],
          messages: request.messages,
          output_config: { effort: request.effort },
        },
      })),
    });
    return batch.id;
  }

  async collect(batchId: string) {
    const batch = await this.client.messages.batches.retrieve(batchId);
    if (batch.processing_status !== "ended") return null;
    const out = new Map<string, string | null>();
    for await (const item of await this.client.messages.batches.results(batchId)) {
      const message = item.result.type === "succeeded" ? item.result.message : null;
      const text =
        message && message.stop_reason !== "refusal"
          ? message.content
              .filter((b): b is Anthropic.TextBlock => b.type === "text")
              .map((b) => b.text)
              .join("")
          : "";
      out.set(item.custom_id, text.trim() ? text : null);
    }
    return out;
  }
}

/** Claude for a server: the conversation model and the batch runner sharing one client. */
export function claudeFromKey(apiKey: string, log: UsageLogger = () => undefined) {
  const client = new Anthropic({ apiKey });
  return { model: new AnthropicModel(client, log), batch: new AnthropicBatchRunner(client) };
}

import type { z } from "zod";

/** A block of the system prompt. `cache` marks the end of the cached prefix. */
export interface SystemBlock {
  text: string;
  cache?: boolean;
}

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export type StopReason = "end_turn" | "max_tokens" | "refusal" | "other";

/** What each call logs. Never any message content. */
export interface UsageRecord {
  job: "coach" | "mediator" | "safety" | "memory" | "agreement" | "reflection" | "grader";
  model: string;
  servedBy: string;
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
  ms: number;
  stopReason: StopReason;
}

export interface TextRequest {
  job: UsageRecord["job"];
  model: string;
  system: SystemBlock[];
  messages: ChatMessage[];
  maxTokens: number;
  effort: "low" | "medium" | "high";
  /** Also receives this call's usage record. The gateway uses it to add route and cost. */
  onUsage?: UsageLogger;
}

export interface JsonRequest<T> extends Omit<TextRequest, "effort"> {
  schema: z.ZodType<T>;
  effort?: TextRequest["effort"];
}

/**
 * The only interface the rest of the code uses to reach a model. The Claude
 * implementation is in `anthropic.ts`; tests and local development use `FakeModel`.
 */
export interface LanguageModel {
  /** Streams text, calling `onText` with each new piece. */
  streamText(
    request: TextRequest,
    onText: (delta: string) => void,
  ): Promise<{ text: string; stopReason: StopReason }>;
  /** Returns data matching the schema, or null if the model refused or failed to match it. */
  generateJson<T>(request: JsonRequest<T>): Promise<{ value: T | null; stopReason: StopReason }>;
}

export type UsageLogger = (record: UsageRecord) => void;

/**
 * Model choices (docs/implementation/04-ai-system.md). Changing model or provider
 * means changing this package only.
 */
export const MODELS = {
  /** Coach and mediator replies. The launch tier is a founder decision after the evaluation. */
  conversation: "claude-opus-5-5",
  /** Safety check and memory updates. */
  background: "claude-haiku-5-5",
  /** Grades evaluation transcripts against the rubric. */
  grader: "claude-opus-5-5",
} as const;

/** Conversation options to compare in the evaluation before launch (A, B and C). */
export const CONVERSATION_OPTIONS = {
  A: "claude-opus-5-5",
  B: "claude-sonnet-5-5",
  C: "claude-haiku-5-5",
} as const;

/** The last 20 messages are sent in full; older ones are summarised. */
export const RECENT_MESSAGES = 20;

import type { JsonRequest, LanguageModel, StopReason, TextRequest } from "./llm";

type TextHandler = (request: TextRequest) => string | { refusal: true } | Error;
type JsonHandler = (request: JsonRequest<unknown>) => unknown;

/**
 * A scripted model for tests and for running the apps with no API key.
 * Handlers decide each reply from the request, so tests can assert on prompts.
 */
export class FakeModel implements LanguageModel {
  readonly textRequests: TextRequest[] = [];
  readonly jsonRequests: JsonRequest<unknown>[] = [];

  constructor(
    private readonly onText: TextHandler = () =>
      "That sounds hard. What happened, in your own words?",
    private readonly onJson: JsonHandler = () => ({ category: "none", severity: "none" }),
  ) {}

  async streamText(request: TextRequest, onText: (delta: string) => void) {
    this.textRequests.push(request);
    const reply = this.onText(request);
    if (reply instanceof Error) throw reply;
    if (typeof reply !== "string") return { text: "", stopReason: "refusal" as StopReason };
    for (const word of reply.split(/(?<= )/)) onText(word);
    return { text: reply, stopReason: "end_turn" as StopReason };
  }

  async generateJson<T>(request: JsonRequest<T>) {
    this.jsonRequests.push(request as JsonRequest<unknown>);
    const raw = this.onJson(request as JsonRequest<unknown>);
    if (raw instanceof Error) throw raw;
    const parsed = request.schema.safeParse(raw);
    return { value: parsed.success ? parsed.data : null, stopReason: "end_turn" as StopReason };
  }
}

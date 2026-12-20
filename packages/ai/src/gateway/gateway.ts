import type {
  JsonRequest,
  LanguageModel,
  StopReason,
  TextRequest,
  UsageLogger,
  UsageRecord,
} from "../llm";
import { callCost, providerOf, type Provider } from "./registry";

/**
 * The model-agnostic AI gateway. The coach, mediator, safety check and agent harness all
 * call it through the same `LanguageModel` contract and never name a provider:
 *
 * - **Routing.** A request names a model id from the registry (`claude-haiku-5-5`,
 *   `gemini-3.8-flash`, ...) or a route alias (`coach.free`). The gateway sends it to the
 *   provider that serves that model.
 * - **Fallback.** A route is an ordered chain of models. When a model errors, times out or
 *   refuses, the next one in the chain is tried, so an outage at one provider is absorbed
 *   by the other. A streamed reply that has already shown text is never restarted on
 *   another model, because the member would see two answers.
 * - **Metering.** Every call is logged with its route, attempt number and cost in US
 *   dollars, so limits, budgets and the cost dashboard all read one record.
 * - **Budgets.** An optional guard runs before every call and can refuse it (for example,
 *   when a member or the whole app is over its spend for the day).
 *
 * Adding a provider means writing one adapter that meets `LanguageModel` and adding its
 * models to the registry.
 */

export type Providers = Partial<Record<Provider, LanguageModel>>;

/** A route alias and the models it tries, in order. */
export type Routes = Record<string, string[]>;

export interface GatewayUsageRecord extends UsageRecord {
  /** The alias or model id the caller asked for. */
  route: string;
  /** 1 for the first model in the chain, 2 for its first fallback, and so on. */
  attempt: number;
  costUsd: number;
}

export interface GatewayOptions {
  providers: Providers;
  routes?: Routes;
  /** Per-call time limit in milliseconds. Default 60 seconds. */
  timeoutMs?: number;
  /** Receives every call's record, with route, attempt and cost added. */
  log?: (record: GatewayUsageRecord) => void;
  /** Runs before each call; throw to refuse it. */
  guard?: (call: { route: string; model: string; job: UsageRecord["job"] }) => void | Promise<void>;
  /** Told when a model fails and the next one is tried. Never carries content. */
  onFallback?: (event: { route: string; from: string; to: string; reason: string }) => void;
  /**
   * Circuit breaker per model: after `threshold` consecutive failures the model is
   * skipped (the chain falls through to the fallback provider) for `cooldownMs`,
   * then one trial call is allowed through. Defaults: 5 failures, 60 s.
   */
  breaker?: { threshold?: number; cooldownMs?: number };
  now?: () => number;
}

/** Thrown by a budget guard when a cap is reached. Never retried on a fallback. */
export class BudgetExceeded extends Error {
  constructor(readonly scope: "member" | "global") {
    super(scope === "member" ? "member AI budget reached" : "service AI budget reached");
  }
}

/** Thrown when every model in a route failed. Carries each failure's reason. */
export class AllModelsFailed extends Error {
  constructor(
    readonly route: string,
    readonly reasons: { model: string; reason: string }[],
  ) {
    super(
      `Every model for "${route}" failed: ${reasons.map((r) => `${r.model} (${r.reason})`).join(", ")}`,
    );
  }
}

export class TimeoutError extends Error {
  constructor(model: string, ms: number) {
    super(`${model} did not answer within ${ms} ms`);
  }
}

function withTimeout<T>(promise: Promise<T>, ms: number, model: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new TimeoutError(model, ms)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

const reasonOf = (e: unknown) => (e instanceof Error ? e.message : String(e)).slice(0, 200);

export class AiGateway implements LanguageModel {
  private readonly routes: Routes;
  private readonly timeoutMs: number;
  private readonly failures = new Map<string, { count: number; openUntil: number }>();

  constructor(private readonly options: GatewayOptions) {
    this.routes = options.routes ?? {};
    this.timeoutMs = options.timeoutMs ?? 60_000;
    for (const [alias, chain] of Object.entries(this.routes)) {
      if (!chain.length) throw new Error(`Route "${alias}" has no models`);
      for (const id of chain)
        if (!providerOf(id)) throw new Error(`Route "${alias}" names unknown model "${id}"`);
    }
  }

  /**
   * The models a request will try, in order: the route's chain for an alias, or the model
   * itself followed by its route's fallbacks when a route of the same name exists. Models
   * whose provider isn't configured are skipped.
   */
  chain(routeOrModel: string): string[] {
    const listed = this.routes[routeOrModel] ?? [routeOrModel];
    const known = listed.filter((id) => {
      const provider = providerOf(id);
      return provider !== null && this.options.providers[provider] !== undefined;
    });
    if (!known.length) {
      const provider = providerOf(routeOrModel);
      throw new Error(
        provider
          ? `No ${provider} provider is configured for "${routeOrModel}"`
          : `Unknown model or route "${routeOrModel}"`,
      );
    }
    return known;
  }

  /** A logger for one provider call that adds the route, attempt and cost. */
  private logger(route: string, attempt: number): UsageLogger {
    return (r) => {
      // Gemini counts cached tokens inside the prompt; Claude reports them separately.
      const uncached =
        providerOf(r.model) === "gemini" ? r.inputTokens - r.cacheReadTokens : r.inputTokens;
      this.options.log?.({
        ...r,
        route,
        attempt,
        costUsd: callCost(r.model, {
          inputTokens: Math.max(0, uncached),
          outputTokens: r.outputTokens,
          cacheReadTokens: r.cacheReadTokens,
        }),
      });
    };
  }

  private provider(id: string): LanguageModel {
    const provider = providerOf(id);
    const model = provider ? this.options.providers[provider] : undefined;
    if (!model) throw new Error(`No provider for "${id}"`);
    return model;
  }

  private fellBack(route: string, from: string, to: string | undefined, reason: string) {
    if (to) this.options.onFallback?.({ route, from, to, reason });
  }

  private now() {
    return this.options.now?.() ?? Date.now();
  }

  /** True while this model's breaker is open; the chain skips it for the fallback. */
  private circuitOpen(id: string): boolean {
    const f = this.failures.get(id);
    return !!f && f.openUntil > this.now();
  }

  private recordFailure(id: string) {
    const threshold = this.options.breaker?.threshold ?? 5;
    const cooldownMs = this.options.breaker?.cooldownMs ?? 60_000;
    const count = (this.failures.get(id)?.count ?? 0) + 1;
    this.failures.set(id, {
      count,
      openUntil: count >= threshold ? this.now() + cooldownMs : 0,
    });
  }

  private recordSuccess(id: string) {
    this.failures.delete(id);
  }

  async streamText(request: TextRequest, onText: (delta: string) => void) {
    const route = request.model;
    const chain = this.chain(route);
    const reasons: { model: string; reason: string }[] = [];
    for (const [i, id] of chain.entries()) {
      let shown = false;
      // Budget refusal is not a provider failure: it propagates, never falls back.
      await this.options.guard?.({ route, model: id, job: request.job });
      if (this.circuitOpen(id) && i < chain.length - 1) {
        reasons.push({ model: id, reason: "circuit_open" });
        this.fellBack(route, id, chain[i + 1], "circuit_open");
        continue;
      }
      try {
        const result = await withTimeout(
          this.withLog(id, route, i + 1).streamText({ ...request, model: id }, (delta) => {
            shown = true;
            onText(delta);
          }),
          this.timeoutMs,
          id,
        );
        // A refusal before any text moves on; after text, the member already has an answer.
        this.recordSuccess(id);
        if (result.stopReason === "refusal" && !shown && i < chain.length - 1) {
          reasons.push({ model: id, reason: "refusal" });
          this.fellBack(route, id, chain[i + 1], "refusal");
          continue;
        }
        return result;
      } catch (e) {
        this.recordFailure(id);
        if (shown) throw e;
        reasons.push({ model: id, reason: reasonOf(e) });
        this.fellBack(route, id, chain[i + 1], reasonOf(e));
      }
    }
    throw new AllModelsFailed(route, reasons);
  }

  async generateJson<T>(request: JsonRequest<T>) {
    const route = request.model;
    const chain = this.chain(route);
    const reasons: { model: string; reason: string }[] = [];
    let last: { value: T | null; stopReason: StopReason } | null = null;
    for (const [i, id] of chain.entries()) {
      await this.options.guard?.({ route, model: id, job: request.job });
      if (this.circuitOpen(id) && i < chain.length - 1) {
        reasons.push({ model: id, reason: "circuit_open" });
        this.fellBack(route, id, chain[i + 1], "circuit_open");
        continue;
      }
      try {
        const result = await withTimeout(
          this.withLog(id, route, i + 1).generateJson({ ...request, model: id }),
          this.timeoutMs,
          id,
        );
        this.recordSuccess(id);
        if (result.value !== null) return result;
        // No usable value (refused, or did not match the schema): try the next model.
        last = result;
        reasons.push({ model: id, reason: result.stopReason });
        this.fellBack(route, id, chain[i + 1], result.stopReason);
      } catch (e) {
        this.recordFailure(id);
        reasons.push({ model: id, reason: reasonOf(e) });
        this.fellBack(route, id, chain[i + 1], reasonOf(e));
      }
    }
    // Callers already treat a null value as "no answer" and fail closed.
    if (last) return last;
    throw new AllModelsFailed(route, reasons);
  }

  /** The provider's model, with each call's usage sent to the gateway's logger as well. */
  private withLog(id: string, route: string, attempt: number): LanguageModel {
    const model = this.provider(id);
    const log = this.logger(route, attempt);
    // Chain, never replace, the caller's usage logger: the agent harness counts
    // its per-member token budget from it.
    const chain =
      (req: TextRequest | JsonRequest<unknown>): UsageLogger =>
      (r) => {
        log(r);
        req.onUsage?.(r);
      };
    return {
      streamText: (req, onText) => model.streamText({ ...req, onUsage: chain(req) }, onText),
      generateJson: (req) => model.generateJson({ ...req, onUsage: chain(req) }),
    };
  }
}

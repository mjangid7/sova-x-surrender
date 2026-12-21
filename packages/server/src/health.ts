import { json } from "./http";
import type { Logger } from "./log";

/**
 * Health/readiness for the deployed functions (issue #10). Unauthenticated and
 * deliberately boring: it proves the function booted with valid configuration
 * (config validation runs at import in _shared/setup.ts) and, when a ping is
 * supplied, that the database answers. It returns no member data, no versions
 * of dependencies and no error detail, so it is safe to expose to uptime checks
 * and the deploy workflow.
 */
export interface HealthDeps {
  environment: string;
  /** Resolves when the database answers; rejects or times out otherwise. */
  ping?: () => Promise<unknown>;
  log?: Logger;
}

const PING_TIMEOUT_MS = 3000;

export function createHealthHandler(deps: HealthDeps) {
  return async (request: Request): Promise<Response> => {
    if (request.method !== "GET" && request.method !== "HEAD")
      return json({ error: "method_not_allowed" }, 405);
    let database: "ok" | "skipped" | "unavailable" = "skipped";
    if (deps.ping) {
      try {
        await Promise.race([
          deps.ping(),
          new Promise((_, reject) =>
            setTimeout(() => reject(new Error("ping timeout")), PING_TIMEOUT_MS),
          ),
        ]);
        database = "ok";
      } catch (error) {
        database = "unavailable";
        // Event + environment only: the error message can quote connection details.
        deps.log?.("health_unavailable", { environment: deps.environment }, error);
      }
    }
    const ok = database !== "unavailable";
    return json(
      {
        status: ok ? "ok" : "unavailable",
        environment: deps.environment,
        checks: { config: "ok", database },
      },
      ok ? 200 : 503,
    );
  };
}

import type { Sql } from "./db";
import type { Logger } from "./log";

/**
 * The checks every member-facing function runs before its own code: which websites may call
 * it, how large a request may be, and how often one login or one network address may call.
 * Wraps a handler, so each function's routes stay as they are.
 */

/** Counts one hit for `key` and says whether it is still within `max` per `windowSeconds`. */
export type RateLimiter = (key: string, windowSeconds: number, max: number) => Promise<boolean>;

export interface GuardOptions {
  /** Website origins allowed to call from a browser (the web app). Native apps send none. */
  allowedOrigins: string[];
  /** Largest request body, in bytes. */
  maxBodyBytes: number;
  /** Requests a minute for one login. */
  perLoginPerMinute: number;
  /** Requests a minute from one network address. Mobile networks in India share addresses
   * between many people (carrier NAT), so this is set high and only stops floods. */
  perAddressPerMinute: number;
  limiter: RateLimiter;
  log: Logger;
  /** The function's name, for logs. */
  name: string;
}

const ALLOWED_HEADERS = "authorization, content-type, x-client-info, apikey, idempotency-key";
const ALLOWED_METHODS = "GET, POST, PUT, DELETE, OPTIONS";

/** Short, irreversible key for a token or an address, so neither is ever stored. */
export async function hashKey(kind: string, value: string): Promise<string> {
  const bytes = new TextEncoder().encode(`${kind}:${value}`);
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  let hex = "";
  for (const b of digest.slice(0, 12)) hex += b.toString(16).padStart(2, "0");
  return `${kind}:${hex}`;
}

/** The caller's address as the platform's proxy reports it (first hop of x-forwarded-for). */
export function clientAddress(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  return forwarded?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "unknown";
}

function corsFor(origin: string | null, allowed: string[]): Record<string, string> {
  const headers: Record<string, string> = {
    "access-control-allow-headers": ALLOWED_HEADERS,
    "access-control-allow-methods": ALLOWED_METHODS,
    vary: "origin",
  };
  if (origin && allowed.includes(origin)) headers["access-control-allow-origin"] = origin;
  return headers;
}

function reply(status: number, error: string, cors: Record<string, string>, extra = {}) {
  return new Response(JSON.stringify({ error }), {
    status,
    headers: { ...cors, "content-type": "application/json", ...extra },
  });
}

export function guard(
  handler: (request: Request) => Promise<Response>,
  options: GuardOptions,
): (request: Request) => Promise<Response> {
  return async (request) => {
    const origin = request.headers.get("origin");
    const cors = corsFor(origin, options.allowedOrigins);

    // A browser on a website we don't know gets no CORS headers, so it can't read replies.
    if (request.method === "OPTIONS")
      return new Response(null, {
        status: origin && !cors["access-control-allow-origin"] ? 403 : 204,
        headers: cors,
      });

    const length = Number(request.headers.get("content-length") ?? 0);
    if (length > options.maxBodyBytes) return reply(413, "too_large", cors);

    const token = request.headers.get("authorization");
    const checks: [string, number][] = [
      [await hashKey("ip", clientAddress(request)), options.perAddressPerMinute],
    ];
    if (token) checks.push([await hashKey("login", token), options.perLoginPerMinute]);
    try {
      for (const [key, max] of checks) {
        if (!(await options.limiter(key, 60, max))) {
          options.log("rate_limited", { function: options.name, kind: key.split(":")[0] ?? "" });
          return reply(429, "rate_limited", cors, { "retry-after": "60" });
        }
      }
    } catch (error) {
      // The limiter's database being down must not take the app down with it.
      options.log("rate_limit_unavailable", { function: options.name }, error);
    }

    const response = await handler(request);
    const headers = new Headers(response.headers);
    headers.delete("access-control-allow-origin");
    for (const [k, v] of Object.entries(cors)) headers.set(k, v);
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  };
}

/** The limiter backed by ops.hit_rate_limit, shared by every function instance. */
export function postgresLimiter(sql: Sql): RateLimiter {
  return async (key, windowSeconds, max) => {
    const [row] = await sql<{ allowed: boolean }[]>`
      select ops.hit_rate_limit(${key}, ${windowSeconds}, ${max}) as allowed`;
    return row?.allowed ?? true;
  };
}

import type { Envelope } from "./crypto";
import type { Sql } from "./db";
import type { Logger } from "./log";

/**
 * The checks every member-facing function runs before its own code: which websites may call
 * it, how large a request may be, and how often one login or one network address may call.
 * Wraps a handler, so each function's routes stay as they are.
 */

/** Counts one hit for `key` and says whether it is still within `max` per `windowSeconds`. */
export type RateLimiter = (key: string, windowSeconds: number, max: number) => Promise<boolean>;

/** Where idempotency keys and their sealed replies live (ops.claim_idempotency and friends). */
export interface IdempotencyStore {
  claim(
    key: string,
  ): Promise<
    | { state: "new" }
    | { state: "pending" }
    | { state: "done"; status: number; reply: string | null }
    | null
  >;
  finish(key: string, status: number, sealedReply: string | null): Promise<void>;
  release(key: string): Promise<void>;
}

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
  /** With these, a write sent with an Idempotency-Key header runs once; retries get its reply. */
  idempotency?: { store: IdempotencyStore; envelope: Envelope };
  log: Logger;
  /** The function's name, for logs. */
  name: string;
}

const ALLOWED_HEADERS =
  "authorization, content-type, x-client-info, apikey, idempotency-key, x-device-id";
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

    const response = await runOnce(handler, request, token, options);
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

const KEY_FORMAT = /^[A-Za-z0-9_-]{8,128}$/;
const WRITES = new Set(["POST", "PUT", "PATCH", "DELETE"]);

/**
 * Runs a write once per Idempotency-Key. A retry of a finished write gets the first reply
 * back (marked idempotent-replay); a retry while the first is still running gets 409. A
 * failure on our side (5xx or a throw) frees the key, so the retry runs again. Streamed
 * replies can't be replayed: a retry of one gets 409 already_sent, and the app refetches.
 */
async function runOnce(
  handler: (request: Request) => Promise<Response>,
  request: Request,
  token: string | null,
  options: GuardOptions,
): Promise<Response> {
  const raw = request.headers.get("idempotency-key");
  const idem = options.idempotency;
  if (!idem || !raw || !token || !WRITES.has(request.method)) return handler(request);
  if (!KEY_FORMAT.test(raw)) return json({ error: "invalid_idempotency_key" }, 400);

  const key = await hashKey(
    "idem",
    `${token}|${request.method} ${new URL(request.url).pathname}|${raw}`,
  );
  let claim;
  try {
    claim = await idem.store.claim(key);
  } catch (error) {
    options.log("idempotency_unavailable", { function: options.name }, error);
    return handler(request);
  }
  if (!claim) return handler(request);
  if (claim.state === "pending") return json({ error: "in_progress" }, 409);
  if (claim.state === "done") {
    if (claim.reply === null) return json({ error: "already_sent" }, 409);
    return new Response(await idem.envelope.decrypt(claim.reply), {
      status: claim.status,
      headers: { "content-type": "application/json", "idempotent-replay": "true" },
    });
  }

  let response: Response;
  try {
    response = await handler(request);
  } catch (error) {
    await idem.store.release(key).catch(() => undefined);
    throw error;
  }
  if (response.status >= 500) {
    await idem.store.release(key).catch(() => undefined);
    return response;
  }
  const streamed = response.headers.get("content-type")?.includes("text/event-stream");
  if (streamed) {
    await idem.store.finish(key, response.status, null).catch(() => undefined);
    return response;
  }
  const text = await response.text();
  await idem.store
    .finish(key, response.status, await idem.envelope.encrypt(text))
    .catch((error: unknown) =>
      options.log("idempotency_unavailable", { function: options.name }, error),
    );
  return new Response(text, { status: response.status, headers: response.headers });
}

function json(body: unknown, status: number) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

/** The idempotency store backed by the ops functions. */
export function postgresIdempotency(sql: Sql): IdempotencyStore {
  return {
    async claim(key) {
      const [row] = await sql<{ state: string; status: number | null; reply: string | null }[]>`
        select state, status, reply from ops.claim_idempotency(${key})`;
      if (!row) return null;
      if (row.state === "done")
        return { state: "done", status: row.status ?? 200, reply: row.reply };
      return { state: row.state === "pending" ? "pending" : "new" };
    },
    async finish(key, status, sealedReply) {
      await sql`select ops.finish_idempotency(${key}, ${status}, ${sealedReply})`;
    },
    async release(key) {
      await sql`select ops.release_idempotency(${key})`;
    },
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

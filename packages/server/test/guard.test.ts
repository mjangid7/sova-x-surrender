import { describe, expect, it } from "vitest";
import { createEnvelope, newKey } from "../src/crypto";
import {
  clientAddress,
  guard,
  hashKey,
  type GuardOptions,
  type IdempotencyStore,
  type RateLimiter,
} from "../src/guard";
import { json } from "../src/http";

/** An in-memory limiter, the same contract as ops.hit_rate_limit. */
function memoryLimiter(): RateLimiter & { keys: string[] } {
  const counts = new Map<string, number>();
  const keys: string[] = [];
  const limiter = (async (key: string, _window: number, max: number) => {
    keys.push(key);
    const n = (counts.get(key) ?? 0) + 1;
    counts.set(key, n);
    return n <= max;
  }) as RateLimiter & { keys: string[] };
  limiter.keys = keys;
  return limiter;
}

const options = (over: Partial<GuardOptions> = {}): GuardOptions => ({
  allowedOrigins: ["https://surrender.app"],
  maxBodyBytes: 1000,
  perLoginPerMinute: 2,
  perAddressPerMinute: 5,
  limiter: memoryLimiter(),
  log: () => undefined,
  name: "me",
  ...over,
});

const ok = async () => json({ ok: true });
const req = (init: RequestInit & { headers?: Record<string, string> } = {}) =>
  new Request("https://x.supabase.co/functions/v1/me/history", init);

describe("guard: which websites may call", () => {
  it("lets the website read replies, and no other site", async () => {
    const handler = guard(ok, options());
    const mine = await handler(req({ headers: { origin: "https://surrender.app" } }));
    expect(mine.headers.get("access-control-allow-origin")).toBe("https://surrender.app");
    const other = await handler(req({ headers: { origin: "https://evil.example" } }));
    expect(other.headers.get("access-control-allow-origin")).toBeNull();
  });

  it("answers preflight for the website and refuses it for others", async () => {
    const handler = guard(ok, options());
    const mine = await handler(
      req({ method: "OPTIONS", headers: { origin: "https://surrender.app" } }),
    );
    expect(mine.status).toBe(204);
    expect(mine.headers.get("access-control-allow-headers")).toContain("idempotency-key");
    const other = await handler(
      req({ method: "OPTIONS", headers: { origin: "https://evil.example" } }),
    );
    expect(other.status).toBe(403);
  });

  it("serves the native app, which sends no origin", async () => {
    const response = await guard(ok, options())(req());
    expect(response.status).toBe(200);
    expect(response.headers.get("access-control-allow-origin")).toBeNull();
  });
});

describe("guard: size and rate", () => {
  it("refuses a body over the limit before the handler runs", async () => {
    let ran = false;
    const handler = guard(async () => ((ran = true), json({})), options());
    const response = await handler(req({ method: "POST", headers: { "content-length": "5000" } }));
    expect(response.status).toBe(413);
    expect(ran).toBe(false);
  });

  it("limits one login, with a retry-after", async () => {
    const handler = guard(ok, options());
    const call = () => handler(req({ headers: { authorization: "Bearer a" } }));
    expect((await call()).status).toBe(200);
    expect((await call()).status).toBe(200);
    const third = await call();
    expect(third.status).toBe(429);
    expect(third.headers.get("retry-after")).toBe("60");
    // Another login on the same network is unaffected.
    expect((await handler(req({ headers: { authorization: "Bearer b" } }))).status).toBe(200);
  });

  it("limits one network address across logins", async () => {
    const handler = guard(ok, options({ perLoginPerMinute: 100 }));
    const statuses = [];
    for (let i = 0; i < 6; i++)
      statuses.push(
        (
          await handler(
            req({ headers: { authorization: `Bearer ${i}`, "x-forwarded-for": "1.2.3.4" } }),
          )
        ).status,
      );
    expect(statuses).toEqual([200, 200, 200, 200, 200, 429]);
  });

  it("never stores a token or an address, only short hashes", async () => {
    const limiter = memoryLimiter();
    await guard(
      ok,
      options({ limiter }),
    )(
      req({
        headers: { authorization: "Bearer secret-token", "x-forwarded-for": "9.9.9.9, 10.0.0.1" },
      }),
    );
    expect(limiter.keys.join(" ")).not.toContain("secret-token");
    expect(limiter.keys.join(" ")).not.toContain("9.9.9.9");
    expect(limiter.keys[0]).toMatch(/^ip:[0-9a-f]{24}$/);
    expect(limiter.keys[1]).toBe(await hashKey("login", "Bearer secret-token"));
  });

  it("keeps serving when the limiter's database is down", async () => {
    const events: string[] = [];
    const handler = guard(
      ok,
      options({
        limiter: async () => {
          throw new Error("db down");
        },
        log: (event) => events.push(event),
      }),
    );
    expect((await handler(req())).status).toBe(200);
    expect(events).toEqual(["rate_limit_unavailable"]);
  });

  it("reads the first forwarded address", () => {
    expect(clientAddress(req({ headers: { "x-forwarded-for": "1.1.1.1, 2.2.2.2" } }))).toBe(
      "1.1.1.1",
    );
    expect(clientAddress(req())).toBe("unknown");
  });
});

describe("guard: idempotent writes", () => {
  function memoryStore(): IdempotencyStore & {
    rows: Map<string, { status: number | null; reply: string | null }>;
  } {
    const rows = new Map<string, { status: number | null; reply: string | null }>();
    return {
      rows,
      async claim(key) {
        const row = rows.get(key);
        if (!row) {
          rows.set(key, { status: null, reply: null });
          return { state: "new" };
        }
        return row.status === null
          ? { state: "pending" }
          : { state: "done", status: row.status, reply: row.reply };
      },
      async finish(key, status, reply) {
        rows.set(key, { status, reply });
      },
      async release(key) {
        rows.delete(key);
      },
    };
  }

  async function setup(handler: (r: Request) => Promise<Response>) {
    const store = memoryStore();
    const envelope = await createEnvelope(newKey("k1"));
    let runs = 0;
    const guarded = guard(
      async (r) => {
        runs++;
        return handler(r);
      },
      options({ perLoginPerMinute: 100, idempotency: { store, envelope } }),
    );
    return { store, guarded, runs: () => runs };
  }

  const write = (key: string, auth = "Bearer a") =>
    req({ method: "POST", headers: { authorization: auth, "idempotency-key": key }, body: "{}" });

  it("runs a write once and replays its reply to the retry, sealed at rest", async () => {
    const { store, guarded, runs } = await setup(async () => json({ saved: "my words" }, 201));
    const first = await guarded(write("key-00000001"));
    const retry = await guarded(write("key-00000001"));
    expect(runs()).toBe(1);
    expect(retry.status).toBe(201);
    expect(retry.headers.get("idempotent-replay")).toBe("true");
    expect(await retry.json()).toEqual(await first.json());
    expect(JSON.stringify([...store.rows.values()])).not.toContain("my words");
  });

  it("frees the key after a server error, so the retry runs again", async () => {
    let fail = true;
    const { guarded, runs } = await setup(async () =>
      fail ? json({ error: "x" }, 503) : json({ ok: 1 }),
    );
    expect((await guarded(write("key-00000002"))).status).toBe(503);
    fail = false;
    expect((await guarded(write("key-00000002"))).status).toBe(200);
    expect(runs()).toBe(2);
  });

  it("keeps each login's keys apart, and ignores reads and requests without a key", async () => {
    const { guarded, runs } = await setup(async () => json({ ok: 1 }));
    await guarded(write("key-00000003", "Bearer a"));
    await guarded(write("key-00000003", "Bearer b"));
    await guarded(
      req({ headers: { authorization: "Bearer a", "idempotency-key": "key-00000003" } }),
    );
    await guarded(req({ method: "POST", headers: { authorization: "Bearer a" }, body: "{}" }));
    expect(runs()).toBe(4);
  });

  it("refuses a malformed key, and reports a write still running", async () => {
    const { store, guarded } = await setup(async () => json({ ok: 1 }));
    expect((await guarded(write("bad key"))).status).toBe(400);
    await store.claim(await hashKey("idem", "Bearer a|POST /functions/v1/me/history|key-00000004"));
    const busy = await guarded(write("key-00000004"));
    expect(busy.status).toBe(409);
    expect(await busy.json()).toEqual({ error: "in_progress" });
  });
});

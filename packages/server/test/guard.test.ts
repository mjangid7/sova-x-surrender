import { describe, expect, it } from "vitest";
import { clientAddress, guard, hashKey, type GuardOptions, type RateLimiter } from "../src/guard";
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

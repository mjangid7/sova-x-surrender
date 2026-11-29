import { describe, expect, it } from "vitest";
import { fetchWithRetry, newIdempotencyKey, writeHeaders } from "../src/lib/api/write";

describe("retry-safe writes", () => {
  it("makes keys the server accepts, different each time", () => {
    const a = newIdempotencyKey();
    expect(a).toMatch(/^[A-Za-z0-9_-]{8,128}$/);
    expect(newIdempotencyKey()).not.toBe(a);
  });

  it("adds a key to writes only", () => {
    expect(writeHeaders("POST", "k")).toEqual({ "idempotency-key": "k" });
    expect(writeHeaders("GET", "k")).toEqual({});
  });

  it("retries a write that got no reply once, with the same key", async () => {
    const keys: (string | undefined)[] = [];
    let calls = 0;
    const fetcher = (async (_url: string, init: RequestInit) => {
      keys.push((init.headers as Record<string, string>)["idempotency-key"]);
      if (++calls === 1) throw new TypeError("Network request failed");
      return new Response("{}", { status: 200 });
    }) as unknown as typeof fetch;
    const response = await fetchWithRetry("https://x/me/checkins", { method: "POST" }, fetcher, 0);
    expect(response.status).toBe(200);
    expect(keys).toHaveLength(2);
    expect(keys[0]).toBe(keys[1]);
  });

  it("does not retry reads or answered writes", async () => {
    let calls = 0;
    const failing = (async () => {
      calls++;
      throw new TypeError("offline");
    }) as unknown as typeof fetch;
    await expect(fetchWithRetry("https://x", { method: "GET" }, failing, 0)).rejects.toThrow();
    expect(calls).toBe(1);
    const answered = (async () => new Response("{}", { status: 503 })) as unknown as typeof fetch;
    expect((await fetchWithRetry("https://x", { method: "POST" }, answered, 0)).status).toBe(503);
  });
});

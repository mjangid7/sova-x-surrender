import { describe, expect, it, vi } from "vitest";
import { createAuthOtpHandler } from "../src/otp";
import type { Sql } from "../src/db";

/** Fake ops.otp_* counters with the same policy numbers as the migration. */
function fakeSql() {
  const sends: { phone: string; device: string | null; at: number }[] = [];
  const fails: { phone: string; at: number }[] = [];
  let now = 1_700_000_000_000;
  const sql = (async (strings: TemplateStringsArray, ...values: unknown[]) => {
    const query = strings.join("?");
    if (query.includes("otp_claim_send")) {
      const [phone, device] = values as [string, string | null];
      const last = sends.filter((s) => s.phone === phone).at(-1);
      if (last && now - last.at < 60_000)
        return [{ allowed: false, retry_after: 42, reason: "cooldown" }];
      if (sends.filter((s) => s.phone === phone).length >= 5)
        return [{ allowed: false, retry_after: 3600, reason: "daily_cap" }];
      if (device && sends.filter((s) => s.device === device).length >= 10)
        return [{ allowed: false, retry_after: 3600, reason: "device_cap" }];
      sends.push({ phone, device, at: now });
      return [{ allowed: true, retry_after: 0, reason: "ok" }];
    }
    if (query.includes("otp_claim_verify")) {
      const [phone] = values as [string];
      const recent = fails.filter((f) => f.phone === phone && now - f.at < 15 * 60_000);
      if (recent.length >= 5) return [{ allowed: false, retry_after: 600, reason: "lockout" }];
      return [{ allowed: true, retry_after: 0, reason: "ok" }];
    }
    if (query.includes("otp_record_verify")) {
      const [phone] = values as [string];
      if (query.includes("false")) fails.push({ phone, at: now });
      return [];
    }
    throw new Error(`unexpected query ${query}`);
  }) as unknown as Sql;
  return { sql, sends, fails, advance: (ms: number) => (now += ms) };
}

function handler(overrides: Partial<Parameters<typeof createAuthOtpHandler>[0]> = {}) {
  const fake = fakeSql();
  const fetchFn = vi.fn(async (url: string) => {
    if (String(url).endsWith("/otp")) return new Response("{}", { status: 200 });
    return new Response(JSON.stringify({ access_token: "a", refresh_token: "r" }), {
      status: 200,
    });
  });
  const handle = createAuthOtpHandler({
    sql: fake.sql,
    supabaseUrl: "http://supabase.test",
    anonKey: "anon",
    hashPepper: "pepper",
    log: () => undefined,
    fetchFn: fetchFn as unknown as typeof fetch,
    ...overrides,
  });
  const post = (route: string, body: unknown, device = "device-1234") =>
    handle(
      new Request(`http://x/functions/v1/auth/${route}`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-device-id": device },
        body: JSON.stringify(body),
      }),
    );
  return { fake, fetchFn, post };
}

const PHONE = "+919876543210";

describe("otp send hardening", () => {
  it("sends once, then enforces the 60s cooldown without calling Auth again", async () => {
    const { post, fetchFn } = handler();
    expect((await post("send", { phone: PHONE })).status).toBe(200);
    const second = await post("send", { phone: PHONE });
    expect(second.status).toBe(429);
    expect(await second.json()).toMatchObject({ error: "rate_limited", retry_after: 42 });
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });

  it("refuses non-Indian numbers before counting or sending", async () => {
    const { post, fetchFn, fake } = handler();
    expect((await post("send", { phone: "+14155552671" })).status).toBe(400);
    expect(fetchFn).not.toHaveBeenCalled();
    expect(fake.sends).toHaveLength(0);
  });

  it("answers send the same for upstream failure (enumeration-safe)", async () => {
    const { post } = handler({
      fetchFn: (async () => new Response("nope", { status: 422 })) as unknown as typeof fetch,
    });
    const res = await post("send", { phone: PHONE });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
  });

  it("stores only hashes, never the raw number", async () => {
    const { post, fake } = handler();
    await post("send", { phone: PHONE });
    expect(fake.sends[0]?.phone).toMatch(/^[0-9a-f]{64}$/);
    expect(fake.sends[0]?.phone).not.toContain("98765");
  });
});

describe("otp verify hardening", () => {
  it("locks out after 5 wrong codes and stops calling Auth", async () => {
    const fetchFn = vi.fn(
      async () => new Response(JSON.stringify({ error: "bad" }), { status: 403 }),
    );
    const { post } = handler({ fetchFn: fetchFn as unknown as typeof fetch });
    for (let i = 0; i < 5; i++) {
      const res = await post("verify", { phone: PHONE, code: "000000" });
      expect(res.status).toBe(400);
      expect(await res.json()).toEqual({ error: "invalid_code" });
    }
    const locked = await post("verify", { phone: PHONE, code: "123456" });
    expect(locked.status).toBe(429);
    expect(await locked.json()).toMatchObject({ error: "rate_limited", retry_after: 600 });
    expect(fetchFn).toHaveBeenCalledTimes(5);
  });

  it("returns session tokens on success and records no failure", async () => {
    const { post, fake } = handler();
    const res = await post("verify", { phone: PHONE, code: "123456" });
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ access_token: "a", refresh_token: "r" });
    expect(fake.fails).toHaveLength(0);
  });

  it("rejects malformed codes without counting an attempt", async () => {
    const { post, fetchFn, fake } = handler();
    expect((await post("verify", { phone: PHONE, code: "12" })).status).toBe(400);
    expect(fetchFn).not.toHaveBeenCalled();
    expect(fake.fails).toHaveLength(0);
  });
});

import { isLoginCode, normaliseIndianMobile } from "@sova/shared";
import type { Sql } from "./db";
import { json, routePath } from "./http";
import type { Logger } from "./log";

/**
 * The `auth` function: phone OTP send/verify, hardened (Phase 0 issue #7, FR-ID-1).
 *
 * Supabase Auth still owns the code, but the app no longer talks to it directly.
 * Every send and verify passes the server-side counters in ops.otp_* first:
 * 60s resend cooldown, 5 sends/number/day, 10 sends/device/day, lockout after
 * 5 wrong codes in 15 minutes (15/day locks until tomorrow). Numbers are stored
 * only as peppered hashes. Responses are enumeration-safe: send always answers
 * the same whether or not the number has an account, and a wrong, expired or
 * never-sent code all read as the same invalid_code.
 */

export interface OtpDeps {
  /** Service-role connection: the ops.otp_* functions are service_role only. */
  sql: Sql;
  supabaseUrl: string;
  anonKey: string;
  /** Pepper for phone/device hashes. Required when deployed (config enforces). */
  hashPepper: string;
  log: Logger;
  fetchFn?: typeof fetch;
}

interface Claim {
  allowed: boolean;
  retry_after: number;
  reason: string;
}

async function hashWithPepper(pepper: string, kind: string, value: string): Promise<string> {
  const bytes = new TextEncoder().encode(`${pepper}:${kind}:${value}`);
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  return [...digest].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function locked(claim: Claim): Response {
  return json({ error: "rate_limited", retry_after: claim.retry_after }, 429);
}

export function createAuthOtpHandler(deps: OtpDeps) {
  const fetchFn = deps.fetchFn ?? fetch;

  async function gotrue(path: string, body: unknown): Promise<Response> {
    return fetchFn(`${deps.supabaseUrl}/auth/v1/${path}`, {
      method: "POST",
      headers: {
        apikey: deps.anonKey,
        authorization: `Bearer ${deps.anonKey}`,
        "content-type": "application/json",
      },
      body: JSON.stringify(body),
    });
  }

  async function hashes(request: Request, phone: string) {
    const device = request.headers.get("x-device-id")?.trim();
    return {
      phoneHash: await hashWithPepper(deps.hashPepper, "phone", phone),
      deviceHash:
        device && /^[A-Za-z0-9_-]{8,128}$/.test(device)
          ? await hashWithPepper(deps.hashPepper, "device", device)
          : null,
    };
  }

  async function send(request: Request, phone: string): Promise<Response> {
    const { phoneHash, deviceHash } = await hashes(request, phone);
    const [claim] = await deps.sql<Claim[]>`
      select * from ops.otp_claim_send(${phoneHash}, ${deviceHash})`;
    if (!claim?.allowed) {
      deps.log("otp_send_refused", { reason: claim?.reason ?? "unknown" });
      return locked(claim ?? { allowed: false, retry_after: 60, reason: "unknown" });
    }
    // Enumeration-safe: whatever Auth says (new number, existing account, provider
    // hiccup), the answer is the same. Only our own caps produce a different reply.
    try {
      const upstream = await gotrue("otp", { phone, channel: "sms", create_user: true });
      if (upstream.status === 429) return json({ error: "rate_limited", retry_after: 60 }, 429);
      if (!upstream.ok) deps.log("otp_send_upstream_error", { status: upstream.status });
    } catch (error) {
      deps.log("otp_send_upstream_error", {}, error);
    }
    return json({ ok: true });
  }

  async function verify(request: Request, phone: string, code: unknown): Promise<Response> {
    if (typeof code !== "string" || !isLoginCode(code)) return json({ error: "invalid_code" }, 400);
    const { phoneHash, deviceHash } = await hashes(request, phone);
    const [claim] = await deps.sql<Claim[]>`select * from ops.otp_claim_verify(${phoneHash})`;
    if (!claim?.allowed) {
      deps.log("otp_verify_locked", { reason: claim?.reason ?? "unknown" });
      return locked(claim ?? { allowed: false, retry_after: 900, reason: "unknown" });
    }
    let upstream: Response;
    try {
      upstream = await gotrue("verify", { phone, token: code, type: "sms" });
    } catch (error) {
      deps.log("otp_verify_upstream_error", {}, error);
      return json({ error: "network" }, 502);
    }
    if (upstream.status === 429) return json({ error: "rate_limited", retry_after: 60 }, 429);
    if (!upstream.ok) {
      await deps.sql`select ops.otp_record_verify(${phoneHash}, ${deviceHash}, false)`;
      return json({ error: "invalid_code" }, 400);
    }
    const session = (await upstream.json()) as {
      access_token?: string;
      refresh_token?: string;
    };
    if (!session.access_token || !session.refresh_token) {
      deps.log("otp_verify_upstream_error", { status: upstream.status });
      return json({ error: "network" }, 502);
    }
    await deps.sql`select ops.otp_record_verify(${phoneHash}, ${deviceHash}, true)`;
    return json({
      ok: true,
      access_token: session.access_token,
      refresh_token: session.refresh_token,
    });
  }

  return async (request: Request): Promise<Response> => {
    if (request.method !== "POST") return json({ error: "not_found" }, 404);
    const route = routePath(new URL(request.url), "auth");
    let body: { phone?: unknown; code?: unknown };
    try {
      body = (await request.json()) as typeof body;
    } catch {
      return json({ error: "invalid" }, 400);
    }
    // India-only OTP (FR-ID-1): anything that is not an Indian mobile is refused
    // with the same shape as other invalid input, before any counting or sending.
    const phone = typeof body.phone === "string" ? normaliseIndianMobile(body.phone) : null;
    if (!phone) return json({ error: "invalid" }, 400);
    if (route === "/send") return send(request, phone);
    if (route === "/verify") return verify(request, phone, body.code);
    return json({ error: "not_found" }, 404);
  };
}

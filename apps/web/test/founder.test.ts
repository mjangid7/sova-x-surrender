import { describe, expect, it } from "vitest";
import { readConfig } from "../lib/config";
import {
  isLiveSession,
  newSession,
  SESSION_HOURS,
  type FounderSecrets,
} from "../lib/founder-session";
import { FailureThrottle, clientAddress } from "../lib/throttle";
import { base32Decode, totpAt, verifyTotp } from "../lib/totp";

/** Base32 of plain text, so the tests hold no secret-looking strings. */
function toBase32(text: string): string {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = "";
  for (const byte of Buffer.from(text)) bits += byte.toString(2).padStart(8, "0");
  let out = "";
  for (let i = 0; i < bits.length; i += 5)
    out += alphabet[parseInt(bits.slice(i, i + 5).padEnd(5, "0"), 2)];
  return out;
}

const SITE_SECRET = "a-site-secret-of-some-length";
const secrets: FounderSecrets = {
  password: "correct horse battery staple",
  totpSecret: toBase32("founder test key one"),
  sessionsAfter: null,
};

describe("founder sessions", () => {
  it("accepts a fresh session and gives each sign-in its own id", () => {
    const now = Date.UTC(2026, 11, 19, 12);
    const a = newSession(secrets, SITE_SECRET, now);
    const b = newSession(secrets, SITE_SECRET, now);
    expect(a.value).not.toBe(b.value);
    expect(a.maxAge).toBe(SESSION_HOURS * 3600);
    expect(isLiveSession(a.value, secrets, SITE_SECRET, now + 1000)).toBe(true);
  });

  it("expires, and ends when the password, code secret or cut-off changes", () => {
    const now = Date.UTC(2026, 11, 19, 12);
    const { value } = newSession(secrets, SITE_SECRET, now);
    expect(isLiveSession(value, secrets, SITE_SECRET, now + SESSION_HOURS * 3600_000)).toBe(false);
    expect(
      isLiveSession(value, { ...secrets, password: "another long password" }, SITE_SECRET, now),
    ).toBe(false);
    expect(
      isLiveSession(
        value,
        { ...secrets, totpSecret: toBase32("founder test key two") },
        SITE_SECRET,
        now,
      ),
    ).toBe(false);
    expect(
      isLiveSession(value, { ...secrets, sessionsAfter: new Date(now + 1) }, SITE_SECRET, now + 2),
    ).toBe(false);
  });

  it("refuses tampered, foreign and old-style cookies", () => {
    const now = Date.now();
    const { value } = newSession(secrets, SITE_SECRET, now);
    expect(isLiveSession(value, secrets, "a-different-site-secret", now)).toBe(false);
    expect(isLiveSession(value.replace("s1.", "s2."), secrets, SITE_SECRET, now)).toBe(false);
    expect(isLiveSession(undefined, secrets, SITE_SECRET, now)).toBe(false);
    expect(isLiveSession("abc.def", secrets, SITE_SECRET, now)).toBe(false);
  });
});

describe("one-time codes", () => {
  it("matches the RFC 6238 test vector", () => {
    // RFC 6238 appendix B, SHA-1, T = 59 s: 94287082 for 8 digits.
    const secret = Buffer.from("12345678901234567890");
    expect(totpAt(secret, 1, 8)).toBe("94287082");
    expect(totpAt(secret, 1)).toBe("287082");
  });

  it("decodes base32 and allows one step of clock drift", () => {
    expect(base32Decode("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ").toString()).toBe(
      "12345678901234567890",
    );
    const now = Date.UTC(2026, 11, 19, 12);
    const step = Math.floor(now / 30_000);
    const key = base32Decode(secrets.totpSecret as string);
    expect(verifyTotp(secrets.totpSecret as string, totpAt(key, step), now)).toBe(true);
    expect(verifyTotp(secrets.totpSecret as string, totpAt(key, step - 1), now)).toBe(true);
    expect(verifyTotp(secrets.totpSecret as string, totpAt(key, step - 3), now)).toBe(false);
    expect(verifyTotp(secrets.totpSecret as string, "12a456", now)).toBe(false);
  });
});

describe("sign-in throttle", () => {
  it("blocks an address after five failures for 15 minutes", () => {
    const t = new FailureThrottle({ perAddress: 5, overall: 30, windowMs: 15 * 60_000 });
    for (let i = 0; i < 5; i++) {
      expect(t.allowed("1.2.3.4", i)).toBe(true);
      t.fail("1.2.3.4", i);
    }
    expect(t.allowed("1.2.3.4", 10)).toBe(false);
    expect(t.allowed("5.6.7.8", 10)).toBe(true);
    expect(t.allowed("1.2.3.4", 15 * 60_000 + 10)).toBe(true);
  });

  it("caps failures across all addresses", () => {
    const t = new FailureThrottle({ perAddress: 5, overall: 3, windowMs: 60_000 });
    for (const a of ["a", "b", "c"]) t.fail(a, 0);
    expect(t.allowed("d", 1)).toBe(false);
  });

  it("reads the first forwarded address", () => {
    expect(clientAddress(new Headers({ "x-forwarded-for": "9.9.9.9, 10.0.0.1" }))).toBe("9.9.9.9");
    expect(clientAddress(new Headers())).toBe("unknown");
  });
});

describe("site configuration", () => {
  const prod = {
    NODE_ENV: "production",
    SUPABASE_URL: "https://x.supabase.co",
    SUPABASE_SERVICE_ROLE_KEY: "key",
    SITE_SECRET: "a-long-production-secret",
    SITE_URL: "https://sova.example",
    LEGAL_ENTITY_NAME: "Example Pvt Ltd",
    LEGAL_ADDRESS: "1 Example Street, Bengaluru",
    GRIEVANCE_OFFICER_NAME: "A. Officer",
    GRIEVANCE_OFFICER_EMAIL: "grievance@example.com",
  };

  it("refuses the memory-store switch on a deployed site", () => {
    expect(() =>
      readConfig({
        NODE_ENV: "production",
        SOVA_ALLOW_MEMORY_STORE: "1",
        SITE_URL: "https://sova.example",
      }),
    ).toThrow(/local testing only/);
    expect(() =>
      readConfig({
        NODE_ENV: "production",
        SOVA_ALLOW_MEMORY_STORE: "1",
        SITE_URL: "http://localhost:3000",
        VERCEL: "1",
      }),
    ).toThrow(/VERCEL is set/);
    // Docker on a laptop still works.
    const local = readConfig({
      NODE_ENV: "production",
      SOVA_ALLOW_MEMORY_STORE: "1",
      SITE_URL: "http://localhost:3000",
    });
    expect(local.dashboardPassword).toBe("founder");
  });

  it("refuses production while the legal details are placeholders", () => {
    expect(() => readConfig({ ...prod, LEGAL_ENTITY_NAME: "" })).toThrow(/LEGAL_ENTITY_NAME/);
    // Local runs keep the visible placeholders.
    expect(() => readConfig({})).not.toThrow();
  });

  it("needs a long password and a one-time code secret for the dashboard in production", () => {
    expect(readConfig(prod).dashboardPassword).toBeNull();
    expect(() => readConfig({ ...prod, DASHBOARD_PASSWORD: "short" })).toThrow(/at least 16/);
    expect(() => readConfig({ ...prod, DASHBOARD_PASSWORD: "a-long-enough-password" })).toThrow(
      /DASHBOARD_TOTP_SECRET is required/,
    );
    const ok = readConfig({
      ...prod,
      DASHBOARD_PASSWORD: "a-long-enough-password",
      DASHBOARD_TOTP_SECRET: secrets.totpSecret as string,
      DASHBOARD_SESSIONS_AFTER: "2026-12-19T00:00:00Z",
    });
    expect(ok.dashboardTotpSecret).toBe(secrets.totpSecret);
    expect(ok.dashboardSessionsAfter?.toISOString()).toBe("2026-12-19T00:00:00.000Z");
    expect(() => readConfig({ ...prod, DASHBOARD_TOTP_SECRET: "short" })).toThrow(/base32/);
  });
});

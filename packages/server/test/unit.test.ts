import { describe, expect, it } from "vitest";
import {
  createEnvelope,
  isFresh,
  localDay,
  newKey,
  previousMonth,
  routePath,
  streak,
} from "../src";
import { expectationsSummary } from "../src/me/context";
import { createModel, loadConfig, type Config } from "../src/config";
import { createMatchHandler, devVerification, type MatchDeps } from "../src/match";
import { reportingLogger } from "../src/log";
import { changeConsent, getConsent } from "../src/me/consent";
import type { MeDeps } from "../src/me/deps";

describe("envelope", () => {
  it("round-trips and never stores plaintext", async () => {
    const envelope = await createEnvelope(newKey("k1"));
    const sealed = await envelope.encrypt("tell nobody");
    expect(sealed).toMatch(/^v1\.k1\./);
    expect(sealed).not.toContain("tell nobody");
    expect(await envelope.decrypt(sealed)).toBe("tell nobody");
  });

  it("decrypts with an older key after rotation", async () => {
    const old = newKey("k1");
    const sealed = await (await createEnvelope(old)).encrypt("before rotation");
    const rotated = await createEnvelope(`${newKey("k2")},${old}`);
    expect(await rotated.decrypt(sealed)).toBe("before rotation");
    expect(await rotated.encrypt("after")).toMatch(/^v1\.k2\./);
  });

  it("rejects tampered ciphertext and bad keys", async () => {
    const envelope = await createEnvelope(newKey("k1"));
    const sealed = await envelope.encrypt("hello");
    const tampered = sealed.slice(0, -2) + (sealed.endsWith("A") ? "BB" : "AA");
    await expect(envelope.decrypt(tampered)).rejects.toThrow();
    await expect(createEnvelope("k1:short")).rejects.toThrow();
    await expect(createEnvelope("")).rejects.toThrow();
  });
});

describe("days", () => {
  it("uses the member's time zone", () => {
    const at = new Date("2026-11-15T20:00:00Z");
    expect(localDay(at, "Asia/Kolkata")).toBe("2026-11-16");
    expect(localDay(at, "Europe/London")).toBe("2026-11-15");
    expect(localDay(at, "Not/AZone")).toBe("2026-11-16");
  });

  it("counts a streak ending today or yesterday", () => {
    expect(streak(["2026-11-15", "2026-11-14", "2026-11-12"], "2026-11-15")).toBe(2);
    expect(streak(["2026-11-14", "2026-11-13"], "2026-11-15")).toBe(2);
    expect(streak(["2026-11-12"], "2026-11-15")).toBe(0);
  });

  it("finds the previous month", () => {
    expect(previousMonth(new Date("2026-11-15T00:00:00Z"))).toBe("2026-10-01");
    expect(previousMonth(new Date("2027-01-03T00:00:00Z"))).toBe("2026-12-01");
  });
});

describe("routing and sessions", () => {
  it("strips the function prefix", () => {
    expect(routePath(new URL("https://x.supabase.co/functions/v1/me/coach/threads"), "me")).toBe(
      "/coach/threads",
    );
    expect(routePath(new URL("http://localhost/me"), "me")).toBe("/");
    expect(routePath(new URL("http://localhost/account/"), "account")).toBe("/");
  });

  it("accepts only a login from the last ten minutes for sensitive actions", () => {
    const now = new Date("2026-11-15T10:00:00Z");
    const at = (minutesAgo: number) => ({
      memberId: "m",
      issuedAt: now.getTime() / 1000 - minutesAgo * 60,
    });
    expect(isFresh(at(2), now)).toBe(true);
    expect(isFresh(at(11), now)).toBe(false);
  });
});

describe("expectationsSummary", () => {
  it("summarises in area order", () => {
    expect(
      expectationsSummary([
        { area: "household", stance: "shared", non_negotiable: false, note: null },
        { area: "money", stance: "i_lead", non_negotiable: true, note: null },
      ]),
    ).toBe("money: wants to lead (non-negotiable); household: wants to share");
    expect(expectationsSummary([])).toBeNull();
  });
});

describe("loadConfig", () => {
  const from = (vars: Record<string, string>) => (name: string) => vars[name];

  it("runs locally on the local defaults", () => {
    const config = loadConfig(from({}));
    expect(config.environment).toBe("local");
    expect(config.deployed).toBe(false);
  });

  it("refuses to start staging or production without their settings", () => {
    expect(() => loadConfig(from({ SOVA_ENV: "staging" }))).toThrow(/required in staging/);
    expect(() => loadConfig(from({ SOVA_ENV: "production" }))).toThrow(/required in production/);
  });

  it("rejects an unknown environment name", () => {
    expect(() => loadConfig(from({ SOVA_ENV: "prod" }))).toThrow(/local, staging or production/);
  });

  it("rejects malformed numeric caps instead of silently disabling them", () => {
    expect(() => loadConfig(from({ AI_GLOBAL_DAILY_USD: "fifty" }))).toThrow(
      /AI_GLOBAL_DAILY_USD must be a number/,
    );
    expect(() => loadConfig(from({ COACH_DAILY_LIMIT: "0" }))).toThrow(
      /COACH_DAILY_LIMIT must be a number >= 1/,
    );
    expect(loadConfig(from({ AI_GLOBAL_DAILY_USD: "0" })).aiGlobalDailyUsd).toBe(0);
  });

  it("requires https URLs and real secret lengths when deployed", () => {
    const deployed = {
      SOVA_ENV: "staging",
      SUPABASE_URL: "http://db.example.com",
      COACH_DB_URL: "postgresql://coach_service:x@db.example.com/postgres",
      MEDIATOR_DB_URL: "postgresql://mediator_service:x@db.example.com/postgres",
      MATCH_DB_URL: "postgresql://match_service:x@db.example.com/postgres",
      SUPABASE_DB_URL: "postgresql://postgres:x@db.example.com/postgres",
      SUPABASE_SERVICE_ROLE_KEY: "service-role-key",
      SUPABASE_ANON_KEY: "anon-key",
      OTP_HASH_PEPPER: "short",
      MESSAGE_KEYS: "k1:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
      SITE_URL: "https://sova.example.com",
      BILLING_WEBHOOK_SECRET: "billing-secret-0123456789",
      JOB_SECRET: "job-secret-0123456789",
    };
    expect(() => loadConfig(from(deployed))).toThrow(/SUPABASE_URL must be an https URL/);
    expect(() => loadConfig(from({ ...deployed, SUPABASE_URL: "https://db.example.com" }))).toThrow(
      /OTP_HASH_PEPPER must be at least 16 characters/,
    );
    const ok = loadConfig(
      from({
        ...deployed,
        SUPABASE_URL: "https://db.example.com",
        OTP_HASH_PEPPER: "a-long-random-pepper-value",
      }),
    );
    expect(ok.environment).toBe("staging");
  });
});

describe("reportingLogger", () => {
  it("logs every event and reports only the ones that carry an error", () => {
    const lines: string[] = [];
    const reports: { name: string; event: string }[] = [];
    const log = reportingLogger(
      (event) => lines.push(event),
      (error, event) => reports.push({ name: (error as Error).name, event }),
    );
    log("ai_call", { model: "claude-haiku-5-5" });
    log("me_error", { route: "GET /history" }, new TypeError("bad"));
    expect(lines).toEqual(["ai_call", "me_error"]);
    expect(reports).toEqual([{ name: "TypeError", event: "me_error" }]);
  });
});

describe("development fallbacks refuse deployed environments", () => {
  const matchDeps = (environment: MatchDeps["environment"]): MatchDeps =>
    ({
      provider: devVerification,
      enabled: true,
      devVerification: true,
      environment,
    }) as MatchDeps;

  it("refuses Match development verification at boot in staging and production", () => {
    expect(() => createMatchHandler(matchDeps("production"))).toThrow(/refused in production/);
    expect(() => createMatchHandler(matchDeps("staging"))).toThrow(/refused in staging/);
    expect(() => createMatchHandler(matchDeps("local"))).not.toThrow();
  });

  it("refuses the scripted model when deployed without a Claude key", () => {
    const deployed = {
      environment: "production",
      deployed: true,
      anthropicKey: undefined,
      geminiKey: undefined,
    } as Config;
    expect(() => createModel(deployed, () => undefined)).toThrow(/ANTHROPIC_API_KEY is required/);
    const local = { ...deployed, environment: "local", deployed: false } as Config;
    expect(createModel(local, () => undefined).model).toBeDefined();
  });
});

describe("consent endpoints", () => {
  const row = {
    id: "4f1c1d1e-8a5b-4c1f-9a7e-2b3c4d5e6f70",
    scope: "checkin_visibility",
    grantee_type: "partner",
    grantee_id: null,
    action: "granted",
    version: "2026-11",
    source: "settings",
    created_at: new Date("2026-12-20T00:00:00.000Z"),
  };
  const deps = (calls: string[]): MeDeps =>
    ({
      sql: {
        begin: async (fn: (tx: unknown) => Promise<unknown>) =>
          fn(async (strings: TemplateStringsArray) => {
            const sql = strings.join("?");
            calls.push(sql);
            if (sql.includes("current_consent")) return [{ ...row, granted: true }];
            return [row];
          }),
      },
      log: () => undefined,
    }) as unknown as MeDeps;

  it("lists current state and history through the ledger functions", async () => {
    const calls: string[] = [];
    const response = await getConsent(deps(calls), "member-1");
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      current: [{ scope: "checkin_visibility", granted: true, granteeType: "partner" }],
      history: [{ action: "granted", createdAt: "2026-12-20T00:00:00.000Z" }],
    });
    expect(calls.join(" ")).toContain("core.current_consent()");
    expect(calls.join(" ")).toContain("core.list_consent_ledger");
    expect(calls.join(" ")).not.toContain("core.consent_ledger");
  });

  it("grants through record_consent and rejects bad scopes and terms revocation", async () => {
    const calls: string[] = [];
    const granted = await changeConsent(deps(calls), "member-1", "checkin_visibility", true, {});
    expect(granted.status).toBe(201);
    expect(calls.join(" ")).toContain("core.record_consent");
    expect((await changeConsent(deps([]), "member-1", "made_up", true, {})).status).toBe(400);
    expect((await changeConsent(deps([]), "member-1", "privacy_terms", false, {})).status).toBe(
      400,
    );
    expect(
      (await changeConsent(deps([]), "member-1", "checkin_visibility", true, { source: "nope" }))
        .status,
    ).toBe(400);
  });
});

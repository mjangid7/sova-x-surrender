/**
 * Entitlements, feature flags and free limits on a real database (issue #9;
 * PRD Q7). Skipped unless TEST_DATABASE_URL points at a superuser connection.
 * Flags are global rows, so this file flips them and always puts them back;
 * test files run one at a time (vitest.config.ts).
 */
import { FakeModel } from "@sova/ai";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  createBillingHandler,
  createEnvelope,
  createMatchHandler,
  createMeHandler,
  createUsHandler,
  devVerification,
  newKey,
  type Envelope,
  type Sql,
} from "../src";

const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url)("entitlements and feature flags on the database", () => {
  let admin: Sql;
  let coach: Sql;
  let mediator: Sql;
  let matchSql: Sql;
  let envelope: Envelope;
  const created: string[] = [];

  const as = (role: string) => {
    const u = new URL(url as string);
    u.username = role;
    u.password = "test-only";
    return postgres(u.toString(), { onnotice: () => undefined });
  };

  beforeAll(async () => {
    admin = postgres(url as string, { onnotice: () => undefined });
    for (const role of ["coach_service", "mediator_service", "match_service"])
      await admin.unsafe(`alter role ${role} login password 'test-only'`);
    coach = as("coach_service");
    mediator = as("mediator_service");
    matchSql = as("match_service");
    envelope = await createEnvelope(newKey("test"));
  });

  afterAll(async () => {
    await admin`update core.feature_flags set enabled = false`;
    if (created.length) await admin`delete from auth.users where id = any(${created}::uuid[])`;
    await coach?.end();
    await mediator?.end();
    await matchSql?.end();
    await admin?.end();
  });

  async function newMember(name = "Asha Rao"): Promise<string> {
    const id = crypto.randomUUID();
    created.push(id);
    await admin`insert into auth.users (id, aud, role, phone)
                values (${id}, 'authenticated', 'authenticated', ${`91${Math.floor(Math.random() * 1e10)}`})`;
    await admin`insert into core.profiles (id, display_name, date_of_birth, relationship_status)
                values (${id}, ${name}, '1995-04-02', 'single')`;
    return id;
  }

  const verify = async (token: string) => ({
    memberId: token,
    issuedAt: Math.floor(Date.now() / 1000),
  });

  function call(
    handler: (r: Request) => Promise<Response>,
    fn: string,
    member: string,
    method: string,
    path: string,
    body?: unknown,
  ) {
    return handler(
      new Request(`http://localhost/functions/v1/${fn}${path}`, {
        method,
        headers: { authorization: `Bearer ${member}`, "content-type": "application/json" },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      }),
    );
  }

  const me = (dailyLimit = 5) =>
    createMeHandler({
      sql: coach,
      model: new FakeModel(),
      envelope,
      verify,
      log: () => undefined,
      dailyLimit,
    });

  const us = () =>
    createUsHandler({
      sql: mediator,
      model: new FakeModel(),
      envelope,
      verify,
      sendPush: async () => undefined,
      log: () => undefined,
      siteUrl: "https://example.test",
    });

  const match = () =>
    createMatchHandler({
      sql: matchSql,
      model: new FakeModel(),
      envelope,
      verify,
      sendPush: async () => undefined,
      log: () => undefined,
      provider: devVerification,
      enabled: true, // env kill-switch on; the DB flag decides
      devVerification: true,
      environment: "local",
      siteUrl: "https://example.test",
    });

  it("flags default off: Us and Match refuse honestly, entitlements say free", async () => {
    await admin`update core.feature_flags set enabled = false`;
    const a = await newMember();

    const usRes = await call(us(), "us", a, "GET", "/space");
    expect(usRes.status).toBe(403);
    expect(await usRes.json()).toMatchObject({ error: "feature_not_available", feature: "us" });

    const matchRes = await call(match(), "match", a, "GET", "/status");
    expect(matchRes.status).toBe(403);
    expect(await matchRes.json()).toMatchObject({
      error: "feature_not_available",
      feature: "match",
    });

    const state = await (await call(me(), "me", a, "GET", "/entitlements")).json();
    expect(state).toMatchObject({
      plan: "free",
      grants: [],
      flags: { usEnabled: false, matchEnabled: false, paywallEnabled: false },
      limits: { coachMessagesPerDay: 5, coachMessagesUsedToday: 0, coachMessagesRemaining: 5 },
    });
  });

  it("flipping us_enabled opens Us; flipping it back closes it again", async () => {
    const a = await newMember();
    await admin`update core.feature_flags set enabled = true where key = 'us_enabled'`;
    try {
      const res = await call(us(), "us", a, "GET", "/space");
      expect(res.status).toBe(200);
      const state = await (await call(me(), "me", a, "GET", "/entitlements")).json();
      expect(state.flags.usEnabled).toBe(true);
    } finally {
      await admin`update core.feature_flags set enabled = false where key = 'us_enabled'`;
    }
    expect((await call(us(), "us", a, "GET", "/space")).status).toBe(403);
  });

  it("a RevenueCat Plus purchase grants, expiry revokes, via entitlements", async () => {
    const a = await newMember();
    const billing = createBillingHandler({
      sql: admin,
      secret: "s3cret",
      acceptSandbox: true,
      log: () => undefined,
    });
    const send = (event: Record<string, unknown>) =>
      billing(
        new Request("http://localhost/functions/v1/billing", {
          method: "POST",
          headers: { authorization: "s3cret", "content-type": "application/json" },
          body: JSON.stringify({ event }),
        }),
      );
    const base = {
      app_user_id: a,
      product_id: "sova_plus_monthly",
      entitlement_ids: ["plus"],
      store: "PLAY_STORE",
      original_transaction_id: `plus-${a}`,
      expiration_at_ms: Date.now() + 30 * 24 * 3600 * 1000,
    };

    await send({ ...base, type: "INITIAL_PURCHASE" });
    let state = await (await call(me(), "me", a, "GET", "/entitlements")).json();
    expect(state.plan).toBe("plus");
    expect(state.grants).toMatchObject([{ plan: "plus", source: "own" }]);
    expect(state.limits.coachMessagesPerDay).toBe(60);
    // No payment details ever leave the server.
    expect(JSON.stringify(state)).not.toContain(`plus-${a}`);

    // Cancellation runs to the paid period's end.
    await send({ ...base, type: "CANCELLATION" });
    state = await (await call(me(), "me", a, "GET", "/entitlements")).json();
    expect(state.plan).toBe("plus");

    // Expiration ends the grant.
    await send({ ...base, type: "EXPIRATION", expiration_at_ms: Date.now() - 1000 });
    state = await (await call(me(), "me", a, "GET", "/entitlements")).json();
    expect(state.plan).toBe("free");
    expect(state.grants).toEqual([]);
  });

  it("the free coach cap refuses with a clear limit, but never a crisis message", async () => {
    const a = await newMember();
    const handler = me(1);
    const first = await call(handler, "me", a, "POST", "/coach", { message: "hello coach" });
    expect(first.status).toBe(200);
    await first.text();

    const over = await call(handler, "me", a, "POST", "/coach", { message: "one more" });
    expect(over.status).toBe(429);
    expect(await over.json()).toMatchObject({
      kind: "daily_limit",
      error: "limit_reached",
      limit: "coach_messages",
      limitValue: 1,
      used: 1,
      remaining: 0,
    });

    // Crisis is never paywalled or counted (FR-CM-3): the fixed helpline
    // response still comes through with the day's limit spent.
    const crisis = await call(handler, "me", a, "POST", "/coach", {
      message: "I want to kill myself",
    });
    expect(crisis.status).toBe(200);
    const text = await crisis.text();
    expect(text).toContain("14416");
    const state = await (await call(me(1), "me", a, "GET", "/entitlements")).json();
    expect(state.limits.coachMessagesUsedToday).toBe(1);
  });
});

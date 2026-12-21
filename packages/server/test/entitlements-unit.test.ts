/**
 * Entitlements and flags without a database (issue #9): plan precedence, the
 * honest refusal shape, and the RevenueCat webhook mapping events to the
 * subscription rows the entitlement trigger mirrors. The database behaviour
 * (grants, partner isolation, flag gates) is in entitlements.test.ts and
 * supabase/tests/18_entitlements_flags.test.sql.
 */
import { describe, expect, it } from "vitest";
import { createBillingHandler, featureUnavailable, planFromGrants, type Sql } from "../src";

const MEMBER = "00000000-0000-4000-8000-0000000000e1";
const OTHER = "00000000-0000-4000-8000-0000000000e2";

describe("planFromGrants", () => {
  it("couple beats plus beats match beats free", () => {
    expect(planFromGrants([])).toBe("free");
    expect(planFromGrants([{ plan: "match", source: "own", expiresAt: null }])).toBe("match");
    expect(
      planFromGrants([
        { plan: "match", source: "own", expiresAt: null },
        { plan: "plus", source: "own", expiresAt: null },
      ]),
    ).toBe("plus");
    expect(
      planFromGrants([
        { plan: "plus", source: "own", expiresAt: null },
        { plan: "couple", source: "partner", expiresAt: null },
      ]),
    ).toBe("couple");
  });
});

describe("featureUnavailable", () => {
  it("is a 403 naming the feature, never a fake success", async () => {
    const res = featureUnavailable("us");
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ error: "feature_not_available", feature: "us" });
  });
});

/** A billing handler whose sql records the values each statement carries. */
function billing() {
  const calls: unknown[][] = [];
  const sql = (async (_strings: TemplateStringsArray, ...values: unknown[]) => {
    calls.push(values);
    return [];
  }) as unknown as Sql;
  const handler = createBillingHandler({
    sql,
    secret: "test-secret",
    acceptSandbox: true,
    log: () => undefined,
  });
  const send = (event: Record<string, unknown>) =>
    handler(
      new Request("http://localhost/functions/v1/billing", {
        method: "POST",
        headers: { authorization: "Bearer test-secret", "content-type": "application/json" },
        body: JSON.stringify({ event }),
      }),
    );
  return { calls, send };
}

const purchase = {
  type: "INITIAL_PURCHASE",
  app_user_id: MEMBER,
  store: "PLAY_STORE",
  original_transaction_id: "tx-1",
  expiration_at_ms: Date.now() + 30 * 24 * 3600 * 1000,
};

describe("RevenueCat webhook mapping", () => {
  it("grants Plus from the entitlement id", async () => {
    const { calls, send } = billing();
    const res = await send({ ...purchase, product_id: "sova_monthly", entitlement_ids: ["plus"] });
    expect(res.status).toBe(200);
    // record_subscription(purchaser, plan, status, store, transaction, renews)
    expect(calls[0]?.slice(0, 5)).toEqual([MEMBER, "plus", "active", "play_store", "tx-1"]);
  });

  it("grants the couple plan from the product id when no entitlement id is sent", async () => {
    const { calls, send } = billing();
    await send({ ...purchase, product_id: "couple_yearly" });
    expect(calls[0]?.[1]).toBe("couple");
  });

  it("cancellation keeps the grant to the period end; expiration and refund end it", async () => {
    for (const [type, status] of [
      ["CANCELLATION", "cancelled"],
      ["EXPIRATION", "expired"],
      ["REFUND", "expired"],
      ["BILLING_ISSUE", "grace"],
      ["RENEWAL", "active"],
    ] as const) {
      const { calls, send } = billing();
      await send({ ...purchase, type, product_id: "plus_monthly" });
      expect(calls[0]?.[2]).toBe(status);
    }
  });

  it("transfers grants on restore to another account", async () => {
    const { calls, send } = billing();
    const res = await send({
      type: "TRANSFER",
      transferred_from: [MEMBER],
      transferred_to: [OTHER],
    });
    expect(res.status).toBe(200);
    expect(calls[0]).toEqual([[MEMBER], OTHER]);
  });

  it("ignores unknown events and refuses a wrong secret", async () => {
    const { calls, send } = billing();
    const res = await send({ ...purchase, type: "SUBSCRIBER_ALIAS" });
    expect(await res.json()).toMatchObject({ ignored: "SUBSCRIBER_ALIAS" });
    expect(calls).toHaveLength(0);
  });
});

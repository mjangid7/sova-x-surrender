import { planForProductId } from "@sova/shared";
import { z } from "zod";
import type { Sql } from "../db";
import { errors, json } from "../http";
import type { Logger } from "../log";

export interface BillingDeps {
  /** A service-role connection: it writes core.subscriptions through two narrow functions. */
  sql: Sql;
  /** The Authorization header value set in the RevenueCat webhook settings. */
  secret: string;
  /** Sandbox purchases count only outside production. */
  acceptSandbox: boolean;
  log: Logger;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

const webhook = z.object({
  event: z.object({
    type: z.string(),
    app_user_id: z.string().nullish(),
    original_app_user_id: z.string().nullish(),
    product_id: z.string().nullish(),
    entitlement_ids: z.array(z.string()).nullish(),
    expiration_at_ms: z.number().nullish(),
    environment: z.string().nullish(),
    store: z.string().nullish(),
    transaction_id: z.string().nullish(),
    original_transaction_id: z.string().nullish(),
    transferred_from: z.array(z.string()).nullish(),
    transferred_to: z.array(z.string()).nullish(),
  }),
});

const STATUS: Record<string, "active" | "grace" | "expired" | "cancelled"> = {
  INITIAL_PURCHASE: "active",
  RENEWAL: "active",
  UNCANCELLATION: "active",
  PRODUCT_CHANGE: "active",
  NON_RENEWING_PURCHASE: "active",
  CANCELLATION: "cancelled",
  BILLING_ISSUE: "grace",
  EXPIRATION: "expired",
  SUBSCRIPTION_PAUSED: "expired",
  // A refund ends the grant at once; it does not run to the period's end.
  REFUND: "expired",
};

const STORE: Record<string, "app_store" | "play_store"> = {
  APP_STORE: "app_store",
  MAC_APP_STORE: "app_store",
  PLAY_STORE: "play_store",
};

function sameSecret(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/**
 * The `billing` server function: RevenueCat's webhook for App Store and Play
 * billing. Each event upserts core.subscriptions through
 * core.record_subscription; a database trigger mirrors that into
 * core.entitlements, the source of truth every limit and gate reads
 * (issue #9). Grant, revoke and expire are status changes: purchase/renewal
 * grant, cancellation runs to the paid period's end, expiration and refund
 * end the grant. The couple plan covers both partners (entitlement follows
 * the purchaser into their shared space); Plus and Match are the purchaser's
 * alone. Replayed events are idempotent — the store transaction id is the
 * key. Events carry no message content.
 */
export function createBillingHandler(deps: BillingDeps): (request: Request) => Promise<Response> {
  return async (request) => {
    if (request.method !== "POST") return errors.notFound();
    const auth = (request.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
    if (!deps.secret || !sameSecret(auth, deps.secret)) return errors.unauthorised();
    let parsed;
    try {
      parsed = webhook.safeParse(await request.json());
    } catch {
      return errors.invalid();
    }
    if (!parsed.success) return errors.invalid();
    const e = parsed.data.event;
    if (e.environment === "SANDBOX" && !deps.acceptSandbox) return json({ ignored: "sandbox" });

    try {
      if (e.type === "TRANSFER") {
        const to = (e.transferred_to ?? []).find((id) => UUID.test(id));
        const from = (e.transferred_from ?? []).filter((id) => UUID.test(id));
        if (!to || !from.length) return json({ ignored: "anonymous" });
        await deps.sql`select core.transfer_subscriptions(${from}::uuid[], ${to}::uuid)`;
        deps.log("billing_event", { type: e.type });
        return json({ ok: true });
      }
      const status = STATUS[e.type];
      if (!status) return json({ ignored: e.type });
      const purchaser = [e.app_user_id, e.original_app_user_id].find((id) => id && UUID.test(id));
      const store = STORE[e.store ?? ""];
      const transaction = e.original_transaction_id ?? e.transaction_id;
      if (!purchaser || !store || !transaction) return json({ ignored: "incomplete" });
      // RevenueCat's entitlement ids name the plan directly (`plus`,
      // `couple`, `match`); fall back to the product id for older setups.
      const plan = planForProductId(e.entitlement_ids?.[0] ?? e.product_id);
      const renews = e.expiration_at_ms ? new Date(e.expiration_at_ms) : null;
      await deps.sql`
        select core.record_subscription(${purchaser}::uuid, ${plan}, ${status}::core.subscription_status,
                                        ${store}::core.store, ${transaction}, ${renews})`;
      deps.log("billing_event", { type: e.type, status, plan });
      return json({ ok: true });
    } catch (error) {
      deps.log(
        "billing_failed",
        {
          type: e.type,
          error: error instanceof Error ? error.name : "unknown",
        },
        error,
      );
      // RevenueCat retries on a server error.
      return json({ error: "server_error" }, 500);
    }
  };
}

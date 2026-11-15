// The `billing` function: RevenueCat's webhook. Writes subscriptions with the service
// role through two narrow database functions, and never reads content.
import postgres from "postgres";
import { createBillingHandler } from "@surrender/server";
import { config, log } from "../_shared/setup.ts";

Deno.serve(
  createBillingHandler({
    sql: postgres(config.serviceDbUrl, { prepare: false, max: 1 }),
    secret: config.billingSecret,
    acceptSandbox: !config.production,
    log,
  }),
);

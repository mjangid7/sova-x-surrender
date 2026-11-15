// The ID provider's callback. Records verified or failed, never the document.
import postgres from "postgres";
import { createVerificationWebhook } from "@surrender/server";
import { config, log } from "../_shared/setup.ts";

Deno.serve(
  createVerificationWebhook({
    sql: postgres(config.serviceDbUrl, { prepare: false, max: 1 }),
    secret: config.verificationSecret ?? "",
    log,
  }),
);

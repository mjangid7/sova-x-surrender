// The `account` function: deletes a member's account in one step. The only function that
// uses the service role, and it never reads content.
import postgres from "postgres";
import { createAccountHandler, expoPush, supabaseLoginRemover } from "@surrender/server";
import { config, guarded, log, verify } from "../_shared/setup.ts";

const sql = postgres(config.serviceDbUrl, { prepare: false, max: 1 });

Deno.serve(
  guarded(
    "account",
    sql,
    createAccountHandler({
      sql,
      verify,
      removeLogin: supabaseLoginRemover(config.supabaseUrl, config.serviceRoleKey),
      sendPush: expoPush(config.expoAccessToken),
      log,
    }),
  ),
);

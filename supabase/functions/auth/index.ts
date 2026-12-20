// The `auth` function: hardened phone OTP send/verify (issue #7). Unauthenticated by
// design — it is how a member logs in — but every attempt is counted server-side
// (ops.otp_*) before Supabase Auth is asked to send or verify a code. Uses the
// service-role connection for those counters; it never reads member content.
import postgres from "postgres";
import { createAuthOtpHandler } from "@sova/server";
import { config, guarded, log } from "../_shared/setup.ts";

const sql = postgres(config.serviceDbUrl, { prepare: false, max: 1 });

Deno.serve(
  guarded(
    "auth",
    sql,
    createAuthOtpHandler({
      sql,
      supabaseUrl: config.supabaseUrl,
      anonKey: config.anonKey,
      hashPepper: config.otpHashPepper,
      log,
    }),
  ),
);

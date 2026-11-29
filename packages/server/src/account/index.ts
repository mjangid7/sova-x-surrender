import { bearer, isFresh, type VerifyToken } from "../auth";
import type { Sql } from "../db";
import { corsHeaders, errors, json, routePath } from "../http";
import type { Logger } from "../log";

export interface AccountDeps {
  /** A service-role connection. This function only deletes; it never reads content. */
  sql: Sql;
  verify: VerifyToken;
  /** Removes the login itself, through the Supabase Auth admin interface. */
  removeLogin: (memberId: string) => Promise<void>;
  log: Logger;
  now?: () => Date;
}

/** Deletes the login through the Supabase Auth admin interface. */
export function supabaseLoginRemover(supabaseUrl: string, serviceRoleKey: string) {
  return async (memberId: string) => {
    const response = await fetch(`${supabaseUrl}/auth/v1/admin/users/${memberId}`, {
      method: "DELETE",
      headers: { apikey: serviceRoleKey, authorization: `Bearer ${serviceRoleKey}` },
    });
    if (!response.ok && response.status !== 404) throw new Error(`auth_admin_${response.status}`);
  };
}

/**
 * DELETE /account: account deletion in one step (01-product-plan.md, "Privacy controls").
 * All private rows go at once, any shared space closes as if the member left it, and the
 * login is removed. Requires a fresh login, so a stolen SIM alone is not enough.
 */
export function createAccountHandler(deps: AccountDeps): (request: Request) => Promise<Response> {
  const now = deps.now ?? (() => new Date());
  return async (request) => {
    if (request.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
    const token = bearer(request);
    const session = token ? await deps.verify(token) : null;
    if (!session) return errors.unauthorised();
    if (`${request.method} ${routePath(new URL(request.url), "account")}` !== "DELETE /")
      return errors.notFound();
    if (!isFresh(session, now())) return json({ error: "login_again" }, 403);
    try {
      await deps.sql`select core.delete_member(${session.memberId}::uuid)`;
      await deps.removeLogin(session.memberId);
    } catch (error) {
      deps.log(
        "account_delete_failed",
        {
          error: error instanceof Error ? error.name : "unknown",
        },
        error,
      );
      return json({ error: "server_error" }, 500);
    }
    deps.log("account_deleted", {});
    return json({ deleted: true });
  };
}

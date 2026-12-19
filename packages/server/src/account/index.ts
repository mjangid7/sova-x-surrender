import { bearer, isFresh, type VerifyToken } from "../auth";
import type { Sql } from "../db";
import { corsHeaders, errors, json, routePath } from "../http";
import type { Logger } from "../log";
import type { SendPush } from "../push";
import { messages as translations } from "@surrender/shared";

export interface AccountDeps {
  /** A service-role connection. This function only deletes; it never reads content. */
  sql: Sql;
  verify: VerifyToken;
  /** Removes the login itself, through the Supabase Auth admin interface. */
  removeLogin: (memberId: string) => Promise<void>;
  log: Logger;
  now?: () => Date;
  /** Tells a partner, in generic words, that the shared space closed. Optional. */
  sendPush?: SendPush;
}

/** The partner's phones in the member's active space, found before the space closes. */
async function partnerPhones(sql: Sql, memberId: string) {
  return sql<{ token: string; language: "en" | "hi" }[]>`
    select t.token, p.language
      from shared.space_members me
      join shared.spaces s on s.id = me.space_id and s.status = 'active'
      join shared.space_members other on other.space_id = s.id and other.member_id <> me.member_id
      join core.profiles p on p.id = other.member_id
      join core.push_tokens t on t.member_id = other.member_id
     where me.member_id = ${memberId}::uuid`;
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
    const phones = deps.sendPush
      ? await partnerPhones(deps.sql, session.memberId).catch(() => [])
      : [];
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
    if (deps.sendPush && phones.length)
      await deps
        .sendPush(
          phones.map((t) => {
            const n = translations[t.language].notifications;
            return {
              to: t.token,
              title: n.spaceClosedTitle,
              body: n.spaceClosedBody,
              data: { url: "/us" },
            };
          }),
        )
        .catch((error) => deps.log("push_failed", { notice: "spaceClosed" }, error));
    return json({ deleted: true });
  };
}

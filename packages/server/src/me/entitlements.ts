import {
  coachLimitForPlan,
  FREE_LIMITS,
  type EntitlementGrant,
  type EntitlementState,
} from "@sova/shared";
import { asMember, type Sql } from "../db";
import { planFromGrants, readFeatureFlags } from "../entitlements";
import { json } from "../http";

export interface EntitlementDeps {
  sql: Sql;
  /** Coach messages a free member may send per day. Defaults to FREE_LIMITS. */
  dailyLimit?: number | undefined;
  /** The higher cap on Plus / the couple plan. Defaults to PAID_LIMITS. */
  planDailyLimit?: number | undefined;
}

/**
 * GET /me/entitlements: the member's plan, live grants (no payment details,
 * and a partner-bought couple plan says only that it exists), the launch
 * flags, and today's coach usage against their limit. This is the check the
 * app uses to hide gated surfaces honestly; enforcement stays server-side
 * on every gated endpoint regardless of what the app shows.
 */
export async function getEntitlements(deps: EntitlementDeps, memberId: string) {
  const state = await asMember(deps.sql, memberId, async (tx) => {
    const grants = await tx<
      {
        plan: EntitlementGrant["plan"];
        source: EntitlementGrant["source"];
        expires_at: Date | null;
      }[]
    >`select plan, source, expires_at from core.my_entitlements()`;
    const flags = await readFeatureFlags(tx);
    const [usage] = await tx<{ n: number }[]>`
      select ops.coach_messages_today(${memberId}::uuid) as n`;
    return { grants, flags, used: usage?.n ?? 0 };
  });

  const grants: EntitlementGrant[] = state.grants.map((g) => ({
    plan: g.plan,
    source: g.source,
    expiresAt: g.expires_at ? new Date(g.expires_at).toISOString() : null,
  }));
  const plan = planFromGrants(grants);
  const coachMessagesPerDay = coachLimitForPlan(plan, {
    free: deps.dailyLimit,
    paid: deps.planDailyLimit,
  });
  const body: EntitlementState = {
    plan,
    grants,
    flags: state.flags,
    limits: {
      coachMessagesPerDay,
      coachMessagesUsedToday: state.used,
      coachMessagesRemaining: Math.max(0, coachMessagesPerDay - state.used),
      topicsPerMonth: plan === "couple" ? null : FREE_LIMITS.topicsPerMonth,
      activeAgreements: plan === "couple" ? null : FREE_LIMITS.activeAgreements,
    },
  };
  return json(body);
}

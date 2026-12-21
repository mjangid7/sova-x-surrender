import {
  featureNotAvailable,
  FLAGS_OFF,
  type EntitlementGrant,
  type FeatureFlagKey,
  type FeatureFlags,
  type Plan,
} from "@sova/shared";
import type { Sql, TransactionSql } from "./db";
import { json } from "./http";

/**
 * Entitlements and feature flags, server side (Phase 0 issue #9; PRD Q7).
 * The database is the source of truth (`core.entitlements`,
 * `core.feature_flags`): grants are written only by the RevenueCat webhook
 * path, flags default off and only operations flips them. Everything here
 * reads through the narrow security-definer functions, so each server
 * function stays inside its role wall — coach, mediator and match services
 * can ask "is this flag on / does this member hold this plan" and learn
 * nothing else.
 */

export { featureNotAvailable };

/** The honest refusal for a gated surface, as a response. */
export function featureUnavailable(feature: "us" | "match"): Response {
  return json(featureNotAvailable(feature), 403);
}

/**
 * Is a launch flag on? Fails closed: an unknown key, a missing row or a
 * database error all read as off, so an unlaunched surface can never open
 * by accident. (A database outage already fails the request's own queries;
 * the flag check simply refuses first.)
 */
export async function featureEnabled(sql: Sql, key: FeatureFlagKey): Promise<boolean> {
  try {
    const [row] = await sql<{ enabled: boolean }[]>`
      select core.feature_enabled(${key}) as enabled`;
    return row?.enabled ?? false;
  } catch {
    return false;
  }
}

/** Every flag, for the entitlement check API. Missing rows read as off. */
export async function readFeatureFlags(tx: TransactionSql): Promise<FeatureFlags> {
  const rows = await tx<{ key: string; enabled: boolean }[]>`
    select key, enabled from core.all_feature_flags()`;
  const flags = { ...FLAGS_OFF };
  for (const row of rows) {
    if (row.key === "us_enabled") flags.usEnabled = row.enabled;
    if (row.key === "match_enabled") flags.matchEnabled = row.enabled;
    if (row.key === "paywall_enabled") flags.paywallEnabled = row.enabled;
  }
  return flags;
}

/** Does the member hold a live grant? Couple counts a partner's purchase. */
export async function hasEntitlement(
  tx: TransactionSql,
  memberId: string,
  plan: "plus" | "couple" | "match",
): Promise<boolean> {
  const [row] = await tx<{ ok: boolean }[]>`
    select core.has_entitlement(${memberId}::uuid, ${plan}) as ok`;
  return row?.ok ?? false;
}

/**
 * The plan that decides the member's limits: couple (own or partner-bought)
 * beats plus beats free. Match is a separate grant and never raises the
 * coach cap on its own.
 */
export function planFromGrants(grants: readonly EntitlementGrant[]): Plan {
  if (grants.some((g) => g.plan === "couple")) return "couple";
  if (grants.some((g) => g.plan === "plus")) return "plus";
  if (grants.some((g) => g.plan === "match")) return "match";
  return "free";
}

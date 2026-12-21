import { z } from "zod";

/**
 * Entitlements, feature flags and free-tier limits (PRD Q7 / FR-CM-1..4,
 * Phase 0 issue #9). The database is the source of truth: `core.entitlements`
 * rows are written only by the RevenueCat webhook path, and
 * `core.feature_flags` defaults every unlaunched surface to off. This module
 * is the shared contract both sides read — plan names, flag names, the limit
 * numbers and the API shapes — so the app can hide a gated surface honestly
 * and the server can refuse it with the same words.
 *
 * Charging starts in Phase 2 (Us). Until then everyone is effectively on the
 * free plan, the limits below are enforced server-side, and there is no
 * purchase flow for Plus. Crisis responses are never paywalled or counted
 * against any limit (FR-CM-3).
 */

/** Every plan a member can be on. `free` is the absence of a live grant. */
export const plans = ["free", "plus", "couple", "match"] as const;
export const plan = z.enum(plans);
export type Plan = z.infer<typeof plan>;

/** Plans that exist as entitlement rows; free never does. */
export const paidPlans = ["plus", "couple", "match"] as const;
export type PaidPlan = (typeof paidPlans)[number];

/**
 * Server-enforced feature flags. All default off in the database; flipping
 * one is an operations action (service role), never something the app or a
 * member can do. `paywall_enabled` gates showing any purchase surface.
 */
export const featureFlagKeys = ["us_enabled", "match_enabled", "paywall_enabled"] as const;
export const featureFlagKey = z.enum(featureFlagKeys);
export type FeatureFlagKey = z.infer<typeof featureFlagKey>;

/** The flags as the API returns them: absence of a row means off. */
export const featureFlags = z.object({
  usEnabled: z.boolean(),
  matchEnabled: z.boolean(),
  paywallEnabled: z.boolean(),
});
export type FeatureFlags = z.infer<typeof featureFlags>;

/** Everything off: what the app assumes until the server says otherwise. */
export const FLAGS_OFF: FeatureFlags = {
  usEnabled: false,
  matchEnabled: false,
  paywallEnabled: false,
};

/**
 * Free-tier limits (FR-CM-3, proposed starting point — tune with beta data).
 * Daily check-in and core Learn are free and unlimited; the coach is capped.
 * The Us numbers only bite once Us opens (Phase 2), but the counters and the
 * refusals already exist server-side.
 */
export const FREE_LIMITS = {
  /** Coach messages a day (Asia/Kolkata day). Crisis replies never count. */
  coachMessagesPerDay: 5,
  /** Mediated Us topics a month for a free couple. */
  topicsPerMonth: 1,
  /** Agreements in force at once for a free couple. */
  activeAgreements: 3,
  /** The weekly check-in is part of the couple plan. */
  weeklyCheckin: false,
} as const;

/** What a paid plan raises the coach cap to; Us limits lift entirely. */
export const PAID_LIMITS = {
  coachMessagesPerDay: 60,
} as const;

/** The coach cap for a plan, with server env overrides applied by the caller. */
export function coachLimitForPlan(
  memberPlan: Plan,
  overrides: { free?: number | undefined; paid?: number | undefined } = {},
): number {
  return memberPlan === "plus" || memberPlan === "couple"
    ? (overrides.paid ?? PAID_LIMITS.coachMessagesPerDay)
    : (overrides.free ?? FREE_LIMITS.coachMessagesPerDay);
}

/**
 * Which plan a store product grants, from its RevenueCat product id.
 * Product ids name their plan (`sova_plus_monthly`, `couple_yearly`,
 * `match_monthly`); anything unrecognised is the couple plan, which is what
 * every product was before Plus existed.
 */
export function planForProductId(productId: string | null | undefined): PaidPlan {
  const id = (productId ?? "").toLowerCase();
  if (id.includes("match")) return "match";
  if (id.includes("plus")) return "plus";
  return "couple";
}

/** One live grant as the member may see it: no payment details, ever. */
export const entitlementGrant = z.object({
  plan: z.enum(paidPlans),
  /** `partner` only for the couple plan bought by the other partner. */
  source: z.enum(["own", "partner"]),
  /** When the current period ends, or null for a grant with no end date. */
  expiresAt: z.string().nullable(),
});
export type EntitlementGrant = z.infer<typeof entitlementGrant>;

/** GET /me/entitlements: the member's plan, flags and today's coach usage. */
export const entitlementState = z.object({
  /** The plan that decides limits: couple beats plus beats free. */
  plan,
  grants: z.array(entitlementGrant),
  flags: featureFlags,
  limits: z.object({
    coachMessagesPerDay: z.number().int().nonnegative(),
    coachMessagesUsedToday: z.number().int().nonnegative(),
    coachMessagesRemaining: z.number().int().nonnegative(),
    topicsPerMonth: z.number().int().nonnegative().nullable(),
    activeAgreements: z.number().int().nonnegative().nullable(),
  }),
});
export type EntitlementState = z.infer<typeof entitlementState>;

/** The free state, for a member with no grants and every flag off. */
export function freeEntitlementState(flags: FeatureFlags = FLAGS_OFF): EntitlementState {
  return {
    plan: "free",
    grants: [],
    flags,
    limits: {
      coachMessagesPerDay: FREE_LIMITS.coachMessagesPerDay,
      coachMessagesUsedToday: 0,
      coachMessagesRemaining: FREE_LIMITS.coachMessagesPerDay,
      topicsPerMonth: FREE_LIMITS.topicsPerMonth,
      activeAgreements: FREE_LIMITS.activeAgreements,
    },
  };
}

/** The honest refusal for a surface whose flag is off (403). */
export function featureNotAvailable(feature: "us" | "match") {
  return {
    error: "feature_not_available",
    feature,
    message:
      feature === "us"
        ? "Us is not available yet. It opens in a later phase; your private Me, Learn and Coach are unaffected."
        : "Match is not available yet. It opens in a later phase, after its safety checks.",
  } as const;
}

/** The clear limit refusal (429): which limit, how much, when it resets. */
export function limitReached(limit: string, limitValue: number, used: number) {
  return {
    error: "limit_reached",
    limit,
    limitValue,
    used,
    remaining: 0,
    resets: "midnight Asia/Kolkata",
  } as const;
}

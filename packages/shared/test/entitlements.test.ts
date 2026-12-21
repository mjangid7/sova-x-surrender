import { describe, expect, it } from "vitest";
import {
  coachLimitForPlan,
  entitlementState,
  featureNotAvailable,
  FLAGS_OFF,
  FREE_LIMITS,
  freeEntitlementState,
  limitReached,
  PAID_LIMITS,
  planForProductId,
} from "../src/index";

describe("entitlements contract (issue #9)", () => {
  it("defaults every launch flag off", () => {
    expect(FLAGS_OFF).toEqual({ usEnabled: false, matchEnabled: false, paywallEnabled: false });
    expect(freeEntitlementState().flags).toEqual(FLAGS_OFF);
  });

  it("free state is the free plan with the free coach cap", () => {
    const state = freeEntitlementState();
    expect(state.plan).toBe("free");
    expect(state.grants).toEqual([]);
    expect(state.limits.coachMessagesPerDay).toBe(FREE_LIMITS.coachMessagesPerDay);
    expect(state.limits.coachMessagesRemaining).toBe(FREE_LIMITS.coachMessagesPerDay);
    expect(entitlementState.parse(state)).toEqual(state);
  });

  it("coach cap rises on Plus and the couple plan, not on Match", () => {
    expect(coachLimitForPlan("free")).toBe(FREE_LIMITS.coachMessagesPerDay);
    expect(coachLimitForPlan("match")).toBe(FREE_LIMITS.coachMessagesPerDay);
    expect(coachLimitForPlan("plus")).toBe(PAID_LIMITS.coachMessagesPerDay);
    expect(coachLimitForPlan("couple")).toBe(PAID_LIMITS.coachMessagesPerDay);
    expect(coachLimitForPlan("free", { free: 3 })).toBe(3);
    expect(coachLimitForPlan("plus", { paid: 30 })).toBe(30);
  });

  it("maps store product and entitlement ids to plans", () => {
    expect(planForProductId("sova_plus_monthly")).toBe("plus");
    expect(planForProductId("plus")).toBe("plus");
    expect(planForProductId("couple_yearly")).toBe("couple");
    expect(planForProductId("match_monthly")).toBe("match");
    // Anything unrecognised is the couple plan, as before Plus existed.
    expect(planForProductId("legacy_quarterly")).toBe("couple");
    expect(planForProductId(null)).toBe("couple");
    expect(planForProductId(undefined)).toBe("couple");
  });

  it("refusals are honest and name the feature or limit", () => {
    expect(featureNotAvailable("us")).toMatchObject({
      error: "feature_not_available",
      feature: "us",
    });
    expect(featureNotAvailable("match").message).toContain("not available yet");
    expect(limitReached("coach_messages", 5, 5)).toEqual({
      error: "limit_reached",
      limit: "coach_messages",
      limitValue: 5,
      used: 5,
      remaining: 0,
      resets: "midnight Asia/Kolkata",
    });
  });
});

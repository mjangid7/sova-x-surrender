import { describe, expect, it } from "vitest";
import { billingKey, StoreBilling, type BillingSdk } from "../src/lib/billing";

function fakeSdk(options: { active?: string[]; error?: unknown } = {}) {
  const calls: { configure: unknown[]; bought: string[] } = { configure: [], bought: [] };
  const pkg = (identifier: string, packageType: string, price: string) => ({
    identifier,
    packageType,
    product: { priceString: price },
  });
  const info = {
    entitlements: { active: Object.fromEntries((options.active ?? []).map((k) => [k, {}])) },
  };
  const sdk: BillingSdk = {
    configure: (c) => void calls.configure.push(c),
    getOfferings: async () => ({
      all: {
        couple: {
          availablePackages: [
            pkg("$rc_three_month", "THREE_MONTH", "₹1,199.00"),
            pkg("$rc_lifetime", "LIFETIME", "₹9,999.00"),
            pkg("$rc_annual", "ANNUAL", "₹3,999.00"),
          ],
        },
      },
    }),
    purchasePackage: async (p) => {
      if (options.error) throw options.error;
      calls.bought.push((p as { identifier: string }).identifier);
      return { customerInfo: info };
    },
    restorePurchases: async () => info,
  };
  return { sdk, calls };
}

describe("StoreBilling", () => {
  it("lists yearly then quarterly with the store's prices, and skips other packages", async () => {
    const { sdk, calls } = fakeSdk();
    const billing = new StoreBilling(sdk, "goog_key", "member-1");
    expect(await billing.options("couple")).toEqual([
      { id: "$rc_annual", period: "yearly", price: "₹3,999.00" },
      { id: "$rc_three_month", period: "quarterly", price: "₹1,199.00" },
    ]);
    expect(await billing.options("match")).toEqual([]);
    // Configured once, with the member's id so the webhook can find them.
    expect(calls.configure).toEqual([{ apiKey: "goog_key", appUserID: "member-1" }]);
  });

  it("buys a package and reports whether the entitlement is active", async () => {
    const paid = fakeSdk({ active: ["couple"] });
    expect(await new StoreBilling(paid.sdk, "k", "m").buy("couple", "$rc_annual")).toBe(true);
    expect(paid.calls.bought).toEqual(["$rc_annual"]);
    const unpaid = fakeSdk();
    expect(await new StoreBilling(unpaid.sdk, "k", "m").buy("couple", "$rc_annual")).toBe(false);
    expect(await new StoreBilling(unpaid.sdk, "k", "m").buy("couple", "missing")).toBe(false);
  });

  it("treats a cancelled store sheet as no purchase, and passes other errors on", async () => {
    const cancelled = fakeSdk({ error: { code: "1", userCancelled: true } });
    expect(await new StoreBilling(cancelled.sdk, "k", "m").buy("couple", "$rc_annual")).toBe(false);
    const broken = fakeSdk({ error: new Error("network") });
    await expect(
      new StoreBilling(broken.sdk, "k", "m").buy("couple", "$rc_annual"),
    ).rejects.toThrow("network");
  });

  it("restores from the store", async () => {
    expect(
      await new StoreBilling(fakeSdk({ active: ["couple"] }).sdk, "k", "m").restore("couple"),
    ).toBe(true);
    expect(await new StoreBilling(fakeSdk().sdk, "k", "m").restore("couple")).toBe(false);
  });
});

describe("billingKey", () => {
  it("picks the platform's key and never sells on the web", () => {
    const keys = { android: "goog_a", ios: "appl_i" };
    expect(billingKey("android", keys)).toBe("goog_a");
    expect(billingKey("ios", keys)).toBe("appl_i");
    expect(billingKey("web", keys)).toBeNull();
    expect(billingKey("android", { android: null, ios: "appl_i" })).toBeNull();
  });
});

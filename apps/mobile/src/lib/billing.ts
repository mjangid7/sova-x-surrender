/**
 * Store billing through RevenueCat (Google Play Billing on Android, which takes UPI, cards
 * and carrier billing; StoreKit on iOS). RevenueCat holds the store keys and sends the
 * `billing` server function a webhook for every purchase, renewal and expiry, so the server,
 * not the app, decides who has a plan.
 *
 * Set up in RevenueCat (names this file expects):
 * - Entitlements `plus`, `couple` and `match` (SOVA Plus, the couple plan and
 *   Match premium; charging starts in Phase 2, so no purchase surface shows
 *   until the paywall_enabled flag opens).
 * - Offerings `plus`, `couple` and `match`, each with a quarterly package (THREE_MONTH) and a
 *   yearly one (ANNUAL). Quarterly and yearly launch first; a monthly package (MONTHLY) is
 *   shown too if it is added later.
 * - Store product ids that contain `plus`, `couple` or `match`, since the webhook tells the
 *   plans apart by entitlement/product id (packages/server/src/billing).
 *
 * The app's public SDK keys come from EXPO_PUBLIC_REVENUECAT_ANDROID_KEY and
 * EXPO_PUBLIC_REVENUECAT_IOS_KEY. Without the key for the platform, purchases show as
 * unavailable, as they did before this was wired.
 */

export type PlanKind = "plus" | "couple" | "match";
export type Period = "quarterly" | "yearly" | "monthly";

/** One way to pay, as the store prices it for this member. */
export interface PlanOption {
  /** The RevenueCat package id. */
  id: string;
  period: Period;
  /** The store's own price text, in the member's currency, e.g. "₹1,199.00". */
  price: string;
}

/** The parts of the RevenueCat SDK this file uses, so it can be tested without a device. */
export interface BillingSdk {
  configure(config: { apiKey: string; appUserID: string }): void;
  getOfferings(): Promise<{
    all: Record<
      string,
      {
        availablePackages: {
          identifier: string;
          packageType: string;
          product: { priceString: string };
        }[];
      }
    >;
  }>;
  purchasePackage(pkg: never): Promise<{ customerInfo: CustomerInfoLike }>;
  restorePurchases(): Promise<CustomerInfoLike>;
}

interface CustomerInfoLike {
  entitlements: { active: Record<string, unknown> };
}

/** The order plans are offered in: the best value first. */
const PERIODS: Record<string, Period> = {
  ANNUAL: "yearly",
  THREE_MONTH: "quarterly",
  MONTHLY: "monthly",
};
const ORDER: Period[] = ["yearly", "quarterly", "monthly"];

/** The cancellation code RevenueCat uses when the member backs out of the store sheet. */
const CANCELLED = "1";

export class StoreBilling {
  private configuredFor: string | null = null;

  constructor(
    private readonly sdk: BillingSdk,
    private readonly apiKey: string,
    private readonly memberId: string,
  ) {}

  /** RevenueCat knows the member by their member id, which the webhook maps back. */
  private ready(): void {
    if (this.configuredFor === this.memberId) return;
    this.sdk.configure({ apiKey: this.apiKey, appUserID: this.memberId });
    this.configuredFor = this.memberId;
  }

  async options(kind: PlanKind): Promise<PlanOption[]> {
    this.ready();
    const offering = (await this.sdk.getOfferings()).all[kind];
    if (!offering) return [];
    return offering.availablePackages
      .flatMap((p) => {
        const period = PERIODS[p.packageType];
        return period ? [{ id: p.identifier, period, price: p.product.priceString }] : [];
      })
      .sort((a, b) => ORDER.indexOf(a.period) - ORDER.indexOf(b.period));
  }

  /**
   * Buys one option. True when the entitlement is active afterwards; false when the member
   * cancelled or the option no longer exists. Other store errors are thrown.
   */
  async buy(kind: PlanKind, optionId: string): Promise<boolean> {
    this.ready();
    const pkg = (await this.sdk.getOfferings()).all[kind]?.availablePackages.find(
      (p) => p.identifier === optionId,
    );
    if (!pkg) return false;
    try {
      const { customerInfo } = await this.sdk.purchasePackage(pkg as never);
      return kind in customerInfo.entitlements.active;
    } catch (error) {
      if (cancelled(error)) return false;
      throw error;
    }
  }

  async restore(kind: PlanKind): Promise<boolean> {
    this.ready();
    const info = await this.sdk.restorePurchases();
    return kind in info.entitlements.active;
  }
}

function cancelled(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  const e = error as { code?: unknown; userCancelled?: unknown };
  return e.userCancelled === true || String(e.code) === CANCELLED;
}

/** The public SDK key for this platform, or null when billing isn't set up for it. */
export function billingKey(
  platform: string,
  keys: { android: string | null; ios: string | null },
): string | null {
  if (platform === "android") return keys.android;
  if (platform === "ios") return keys.ios;
  return null; // The web app doesn't sell plans.
}

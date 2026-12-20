import { Platform } from "react-native";
import {
  billingKey,
  StoreBilling,
  type BillingSdk,
  type PlanKind,
  type PlanOption,
} from "./billing";
import { config } from "./config";
import { LocalMatchApi, LocalUsApi, type MatchApi, type UsApi } from "./api";

export type { PlanOption } from "./billing";

/**
 * Buying the couple plan or Match membership. In store builds this goes through
 * RevenueCat (lib/billing.ts), with the member's id as RevenueCat's app user id so the
 * billing webhook can find them. Without RevenueCat's key for the platform, store builds
 * show purchases as unavailable; in development a purchase switches the plan on locally.
 */
export interface Purchases {
  available: boolean;
  /** The ways to pay, best value first, with the store's prices. */
  options(): Promise<PlanOption[]>;
  /** Buys one option, or the first one when none is given. */
  buy(optionId?: string): Promise<boolean>;
  restore(): Promise<boolean>;
}

const UNAVAILABLE: Purchases = {
  available: false,
  options: async () => [],
  buy: async () => false,
  restore: async () => false,
};

/** Development builds: no store, the plan switches on locally. */
function local(turnOn: () => Promise<unknown>): Purchases {
  return {
    available: true,
    options: async () => [
      { id: "dev-yearly", period: "yearly", price: "(development)" },
      { id: "dev-quarterly", period: "quarterly", price: "(development)" },
    ],
    buy: async () => {
      await turnOn();
      return true;
    },
    restore: async () => {
      await turnOn();
      return true;
    },
  };
}

/** The RevenueCat SDK, loaded only on a phone: the web app doesn't sell plans. */
async function sdk(): Promise<BillingSdk> {
  const { default: RevenueCat } = await import("react-native-purchases");
  return {
    configure: (c) => RevenueCat.configure(c),
    getOfferings: () => RevenueCat.getOfferings(),
    purchasePackage: (pkg) => RevenueCat.purchasePackage(pkg),
    restorePurchases: () => RevenueCat.restorePurchases(),
  };
}

const billings = new Map<string, Promise<StoreBilling>>();

function store(kind: PlanKind, memberId: string | null | undefined): Purchases {
  const apiKey = billingKey(Platform.OS, config.revenueCat);
  if (!apiKey || !memberId) return UNAVAILABLE;
  const billing = () => {
    let b = billings.get(memberId);
    if (!b) {
      b = sdk().then((s) => new StoreBilling(s, apiKey, memberId));
      billings.set(memberId, b);
    }
    return b;
  };
  return {
    available: true,
    options: async () => (await billing()).options(kind),
    buy: async (optionId) => {
      const b = await billing();
      const id = optionId ?? (await b.options(kind))[0]?.id;
      return id ? b.buy(kind, id) : false;
    },
    restore: async () => (await billing()).restore(kind),
  };
}

export function purchasesFor(api: UsApi | null, memberId?: string | null): Purchases {
  if (api instanceof LocalUsApi) return local(() => api.setPlan(true));
  return store("couple", memberId);
}

/**
 * Match membership (₹599 a month for men, ₹299 for women, the same features). Match is
 * parked until Me and Us show retention; the store wiring is the same as the couple plan's.
 */
export function matchPurchasesFor(api: MatchApi | null, memberId?: string | null): Purchases {
  if (api instanceof LocalMatchApi) return local(() => api.setMembership(true));
  return store("match", memberId);
}

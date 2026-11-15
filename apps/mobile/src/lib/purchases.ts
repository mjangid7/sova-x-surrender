import { LocalMatchApi, LocalUsApi, type MatchApi, type UsApi } from "./api";

/**
 * Buying the couple plan. In store builds this goes through RevenueCat, with the member's
 * id as RevenueCat's app user id so the billing webhook can find them. Until the RevenueCat
 * project and store products exist, store builds show the plan as unavailable; in
 * development a purchase switches the plan on locally.
 */
export interface Purchases {
  available: boolean;
  buy(): Promise<boolean>;
  restore(): Promise<boolean>;
}

export function purchasesFor(api: UsApi | null): Purchases {
  if (api instanceof LocalUsApi)
    return {
      available: true,
      buy: async () => {
        await api.setPlan(true);
        return true;
      },
      restore: async () => {
        await api.setPlan(true);
        return true;
      },
    };
  return { available: false, buy: async () => false, restore: async () => false };
}

/**
 * Match membership (₹599 a month for men, ₹299 for women, the same features). Like the
 * couple plan, it is a stub until the RevenueCat products exist; in development it
 * switches membership on locally.
 */
export function matchPurchasesFor(api: MatchApi | null): Purchases {
  if (api instanceof LocalMatchApi)
    return {
      available: true,
      buy: async () => {
        await api.setMembership(true);
        return true;
      },
      restore: async () => {
        await api.setMembership(true);
        return true;
      },
    };
  return { available: false, buy: async () => false, restore: async () => false };
}

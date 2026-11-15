import { LocalUsApi, type UsApi } from "./api";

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

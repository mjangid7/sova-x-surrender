import { PageHero } from "@/components/page";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Body, Button, Card, ErrorText, Heading, Screen, Small } from "@/components/ui";
import { useUsApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { purchasesFor } from "@/lib/purchases";
import { useEntitlements, useSpace } from "@/lib/queries";

/**
 * The couple plan: one purchase covers both partners, and restore works on a new phone.
 * The store prices each option (quarterly and yearly first), so prices are never typed here.
 */
export default function Plan() {
  const { m } = useI18n();
  const t = m.us.plan;
  const api = useUsApi();
  const memberId = useAuth().session?.userId;
  const purchases = purchasesFor(api, memberId);
  const queryClient = useQueryClient();
  const has = useSpace().data?.space?.plan ?? false;
  // No purchase surface until the paywall opens (paywall_enabled, Phase 2).
  const paywallOpen = useEntitlements().data?.flags.paywallEnabled === true;
  const options = useQuery({
    queryKey: ["us", "plan-options", memberId ?? null],
    queryFn: () => purchases.options(),
    enabled: purchases.available && paywallOpen && !has,
  });
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run(action: "buy" | "restore", optionId?: string) {
    setBusy(optionId ?? action);
    setError(null);
    const ok = await (action === "buy" ? purchases.buy(optionId) : purchases.restore()).catch(
      () => false,
    );
    setBusy(null);
    if (!ok) setError(m.us.tryAgain);
    await queryClient.invalidateQueries({ queryKey: ["us"] });
  }

  return (
    <Screen>
      <PageHero title={t.title} intro={t.detail} />
      <Card>
        <Heading>{t.price}</Heading>
        {Object.values(t.features).map((f) => (
          <Body key={f}>✓ {f}</Body>
        ))}
      </Card>
      {has ? (
        <Body>{t.active}</Body>
      ) : purchases.available && paywallOpen ? (
        <>
          {(options.data ?? []).map((o) => (
            <Button
              key={o.id}
              label={`${t.periods[o.period]} · ${o.price}`}
              onPress={() => void run("buy", o.id)}
              busy={busy === o.id}
            />
          ))}
          {options.isSuccess && !options.data.length && <Small>{t.unavailable}</Small>}
          {options.isError && <ErrorText>{m.us.tryAgain}</ErrorText>}
          <Button
            label={t.restore}
            variant="quiet"
            onPress={() => void run("restore")}
            busy={busy === "restore"}
          />
        </>
      ) : (
        <Small>{t.unavailable}</Small>
      )}
      {error && <ErrorText>{error}</ErrorText>}
    </Screen>
  );
}

import { PageHero } from "@/components/page";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Body, Button, Card, ErrorText, Heading, Screen, Small } from "@/components/ui";
import { useUsApi } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { purchasesFor } from "@/lib/purchases";
import { useSpace } from "@/lib/queries";

/** The couple plan: one purchase covers both partners, and restore works on a new phone. */
export default function Plan() {
  const { m } = useI18n();
  const t = m.us.plan;
  const api = useUsApi();
  const purchases = purchasesFor(api);
  const queryClient = useQueryClient();
  const has = useSpace().data?.space?.plan ?? false;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(action: "buy" | "restore") {
    setBusy(true);
    setError(null);
    const ok = await purchases[action]();
    setBusy(false);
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
      ) : purchases.available ? (
        <>
          <Button label={t.buy} onPress={() => void run("buy")} busy={busy} />
          <Button label={t.restore} variant="quiet" onPress={() => void run("restore")} />
        </>
      ) : (
        <Small>{t.unavailable}</Small>
      )}
      {error && <ErrorText>{error}</ErrorText>}
    </Screen>
  );
}

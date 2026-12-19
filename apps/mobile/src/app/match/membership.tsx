import { PageHero } from "@/components/page";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Body, Button, Card, ErrorText, Heading, Screen, Small } from "@/components/ui";
import { useMatchApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { matchPurchasesFor } from "@/lib/purchases";
import { useMatchStatus } from "@/lib/queries";
import { withMatchGate } from "@/components/match-gate";

/** Match membership: one price per gender, the same features for everyone. */
function Membership() {
  const { m } = useI18n();
  const t = m.match.membership;
  const api = useMatchApi();
  const purchases = matchPurchasesFor(api, useAuth().session?.userId);
  const queryClient = useQueryClient();
  const status = useMatchStatus().data;
  const has = status?.checks.membership ?? false;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  async function run(action: "buy" | "restore") {
    setBusy(true);
    setError(false);
    const ok = await (action === "buy" ? purchases.buy() : purchases.restore()).catch(() => false);
    setBusy(false);
    if (!ok) setError(true);
    await queryClient.invalidateQueries({ queryKey: ["match"] });
  }

  // The price follows the gender on the Match profile, once there is one.
  const gender = status?.profile?.gender;
  return (
    <Screen>
      <PageHero title={t.title} />
      <Card>
        {gender !== "woman" && <Heading>{t.priceMen}</Heading>}
        {gender !== "man" && <Heading>{t.priceWomen}</Heading>}
        <Body>{t.detail}</Body>
      </Card>
      {has ? (
        <Body>✓ {m.match.checks.membership}</Body>
      ) : purchases.available ? (
        <>
          <Button label={t.buy} onPress={() => void run("buy")} busy={busy} />
          <Button label={t.restore} variant="quiet" onPress={() => void run("restore")} />
        </>
      ) : (
        <Small>{t.unavailable}</Small>
      )}
      {error && <ErrorText>{m.match.tryAgain}</ErrorText>}
    </Screen>
  );
}

export default withMatchGate(Membership);

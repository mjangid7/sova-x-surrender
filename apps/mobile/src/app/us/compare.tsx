import { useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { View } from "react-native";
import { format, type ExpectationStance } from "@surrender/shared";
import { SharedBadge } from "@/components/us";
import { Body, Button, Card, Heading, Screen, Small, Title } from "@/components/ui";
import { useUsApi } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { useComparison, useSpace } from "@/lib/queries";
import { space } from "@/lib/theme";

/**
 * Where the two agree and differ, shown only after both agreed (a separate consent,
 * 05-security-and-privacy.md). Each difference can become a topic.
 */
export default function Compare() {
  const { m } = useI18n();
  const t = m.us.compare;
  const api = useUsApi();
  const queryClient = useQueryClient();
  const { data } = useComparison();
  const partner = useSpace().data?.space?.partner?.name ?? "";
  const stance = (s: ExpectationStance) =>
    (m.quiz.choices as Record<string, { label: string } | undefined>)[s]?.label ?? s;

  async function consent(agree: boolean) {
    await api?.setCompareConsent(agree);
    void queryClient.invalidateQueries({ queryKey: ["us"] });
  }

  return (
    <Screen>
      <Title>{t.title}</Title>
      <SharedBadge label={m.us.bothSee} />
      {!data?.meAgreed ? (
        <>
          <Body>{format(t.consent, { name: partner })}</Body>
          <Button label={t.agree} onPress={() => void consent(true)} />
        </>
      ) : !data.partnerAgreed ? (
        <Body muted>{format(t.waiting, { name: partner })}</Body>
      ) : (
        data.areas.map((row) => (
          <Card key={row.area}>
            <Heading>{m.quiz.areas[row.area]}</Heading>
            <Small>{row.aligned ? t.aligned : t.differ}</Small>
            <View style={{ gap: space.xs }}>
              <Body>
                {t.you}: {stance(row.myStance)}
                {row.myNonNegotiable ? ` (${t.nonNegotiable})` : ""}
              </Body>
              <Body>
                {partner}: {stance(row.partnerStance)}
                {row.partnerNonNegotiable ? ` (${t.nonNegotiable})` : ""}
              </Body>
            </View>
            {!row.aligned && (
              <Button
                label={t.talk}
                variant="quiet"
                onPress={() =>
                  router.push({ pathname: "/us/topic/new", params: { area: row.area } })
                }
              />
            )}
          </Card>
        ))
      )}
      {data?.meAgreed && (
        <Button label={t.withdraw} variant="quiet" onPress={() => void consent(false)} />
      )}
      <Button label={m.me.back} variant="quiet" onPress={() => router.back()} />
    </Screen>
  );
}

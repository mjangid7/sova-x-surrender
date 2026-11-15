import { Body, Card, Heading, PrivateBadge, Screen, Title } from "@/components/ui";
import { useI18n } from "@/lib/i18n";
import { useReflections } from "@/lib/queries";

/** The private monthly progress reflections. Never a score, and only the member sees them. */
export default function Reflections() {
  const { m } = useI18n();
  const { data } = useReflections();
  const monthName = (period: string) =>
    new Date(`${period}T00:00:00Z`).toLocaleDateString("en-IN", {
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    });
  return (
    <Screen>
      <Title>{m.me.settings.reflectionsTitle}</Title>
      <PrivateBadge label={m.me.onlyYou} />
      {data && !data.length && <Body muted>{m.me.settings.reflectionsEmpty}</Body>}
      {(data ?? []).map((r) => (
        <Card key={r.period}>
          <Heading>{monthName(r.period)}</Heading>
          <Body>{r.text}</Body>
        </Card>
      ))}
    </Screen>
  );
}

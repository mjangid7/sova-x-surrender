import { router } from "expo-router";
import { Body, Button, Card, Heading, Small } from "@/components/ui";
import { colors } from "@/lib/theme";
import { dayOffset, daysBetween, today } from "@/lib/dates";
import { PARTNER, cyclePhase, explainToday, repairCards } from "@/preview/content";
import { shareText } from "@/lib/share";
import { Callout, PreviewScreen } from "@/preview/ui";

/**
 * The partner's side of cycle care (Tides): only the phase name and a care cue, because that
 * is all the tracking partner chose to share. Plus "Explain today" and "Repair" cards.
 */
export default function CycleCues() {
  const phase = cyclePhase(daysBetween(dayOffset(-19), today()) + 1);
  return (
    <PreviewScreen
      title="Cycle care"
      who="shared"
      intro={`${PARTNER} chose to share her phase and care cues. Her dates and symptoms stay private.`}
    >
      <Card>
        <Small>{PARTNER} today</Small>
        <Heading>{phase.name} phase</Heading>
        <Body>{phase.plain}</Body>
      </Card>
      <Callout title="Today's way to connect">
        <Body>{phase.cue}</Body>
      </Callout>
      <Heading>Explain today</Heading>
      <Small>Ready-made words, for whoever is tracking, to say how today feels.</Small>
      {explainToday.map((t) => (
        <Card key={t}>
          <Body>{t}</Body>
          <Button label="Send" variant="quiet" onPress={() => void shareText(t)} />
        </Card>
      ))}
      <Heading>Repair</Heading>
      {repairCards.map((t) => (
        <Callout key={t} color={colors.accent}>
          <Body>{t}</Body>
        </Callout>
      ))}
      <Button
        label="Your own cycle care"
        variant="quiet"
        onPress={() => router.push("/grow/cycle")}
      />
    </PreviewScreen>
  );
}

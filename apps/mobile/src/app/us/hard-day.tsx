import { useState } from "react";
import { Body, Button, Card, Heading, Small } from "@/components/ui";
import { PARTNER, hardDayHelps } from "@/preview/content";
import { usePreview } from "@/preview/store";
import { Callout, Chip, Chips, PreviewScreen } from "@/preview/ui";

/** Hard day (Tides): one tap to say today is heavy and what would help. */
export default function HardDay() {
  const { state, update } = usePreview();
  const [helps, setHelps] = useState<string[]>(state.hardDaySent?.helps ?? []);
  if (state.hardDaySent) {
    return (
      <PreviewScreen title="Hard day" who="shared">
        <Callout title={`Sent to ${PARTNER}`}>
          <Body>
            Today is heavy. What would help: {state.hardDaySent.helps.join(", ").toLowerCase()}.
          </Body>
        </Callout>
        <Small>{PARTNER} was notified. No explanation needed.</Small>
        <Button
          label="Clear"
          variant="quiet"
          onPress={() => update((s) => ({ ...s, hardDaySent: null }))}
        />
      </PreviewScreen>
    );
  }
  return (
    <PreviewScreen
      title="Hard day"
      who="shared"
      intro={`Let ${PARTNER} know today is heavy, and how they can take the lead tonight.`}
    >
      <Card>
        <Heading>What would help?</Heading>
        <Chips>
          {hardDayHelps.map((h) => (
            <Chip
              key={h}
              label={h}
              selected={helps.includes(h)}
              onPress={() =>
                setHelps((x) => (x.includes(h) ? x.filter((y) => y !== h) : [...x, h]))
              }
            />
          ))}
        </Chips>
      </Card>
      <Button
        label={`Send to ${PARTNER}`}
        disabled={!helps.length}
        onPress={() =>
          update((s) => ({ ...s, hardDaySent: { helps, at: new Date().toISOString() } }))
        }
      />
    </PreviewScreen>
  );
}

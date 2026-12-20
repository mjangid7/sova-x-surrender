import { useState } from "react";
import { View } from "react-native";
import { Body, Button, Card, Field, Heading, Small } from "@/components/ui";
import { space } from "@/lib/theme";
import { today } from "@/lib/dates";
import { dutyRoles } from "@/preview/content";
import { usePreview } from "@/preview/store";
import { Callout, Chip, Chips, PreviewScreen } from "@/preview/ui";

const scale = ["Fell short", "Okay", "Did well"];

/** The nightly role and duty review (True Stoic), with a coach reply (FitGether). */
export default function Review() {
  const { state, update } = usePreview();
  const existing = state.reviews.find((r) => r.day === today());
  const [roles, setRoles] = useState<Record<string, number>>(existing?.roles ?? {});
  const [note, setNote] = useState(existing?.note ?? "");
  const [done, setDone] = useState(!!existing);

  const weakest = Object.entries(roles).sort((a, b) => a[1] - b[1])[0];
  const reply =
    weakest && weakest[1] === 0
      ? `Thank you for being honest about “${weakest[0]}”. One small repair tomorrow is enough: what's the smallest thing that would show you care?`
      : "A steady day. Notice what made it work, so you can do it again on a harder day.";

  function save() {
    update((s) => ({
      ...s,
      reviews: [...s.reviews.filter((r) => r.day !== today()), { day: today(), roles, note }],
      practiceDays: [...new Set([...s.practiceDays, today()])],
    }));
    setDone(true);
  }

  return (
    <PreviewScreen
      title="Nightly review"
      who="private"
      intro="How well did I fulfil my roles and duties today?"
    >
      {dutyRoles.map((role) => (
        <Card key={role}>
          <Heading>{role}</Heading>
          <Chips>
            {scale.map((label, i) => (
              <Chip
                key={label}
                label={label}
                selected={roles[role] === i}
                onPress={() => setRoles((r) => ({ ...r, [role]: i }))}
              />
            ))}
          </Chips>
        </Card>
      ))}
      <Field
        label="One thing I'll do better tomorrow"
        value={note}
        onChangeText={setNote}
        multiline
      />
      {done ? (
        <Callout title="Coach">
          <Body>{reply}</Body>
        </Callout>
      ) : (
        <View style={{ gap: space.sm }}>
          <Button label="Finish review" onPress={save} disabled={Object.keys(roles).length < 2} />
          <Small>Rate at least two roles. Skip any that didn't apply today.</Small>
        </View>
      )}
    </PreviewScreen>
  );
}

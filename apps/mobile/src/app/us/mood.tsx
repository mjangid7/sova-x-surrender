import { useState } from "react";
import { Text, View } from "react-native";
import { Button, Card, Field, Heading, Small } from "@/components/ui";
import { colors, font, radius, space } from "@/lib/theme";
import { PARTNER, moods } from "@/preview/content";
import { usePreview } from "@/preview/store";
import { Chip, Chips, PreviewScreen } from "@/preview/ui";

/** A live mood status your partner can see for 24 hours (Knowly). */
export default function Mood() {
  const { state, update } = usePreview();
  const [custom, setCustom] = useState("");
  return (
    <PreviewScreen
      title="Moods"
      who="shared"
      intro="A status lasts 24 hours. Playful or direct, it saves a whole conversation."
    >
      <View
        style={{
          backgroundColor: colors.primary,
          borderRadius: radius.lg,
          padding: space.xl,
          gap: space.sm,
        }}
      >
        <Text style={{ fontFamily: font.bodySemibold, color: colors.surface, fontSize: 13 }}>
          {PARTNER} · 2 hours ago
        </Text>
        <Text style={{ fontFamily: font.heading, color: colors.surface, fontSize: 28 }}>
          ⚡ Stressed, be gentle
        </Text>
        <Text style={{ fontFamily: font.body, color: colors.surface }}>
          “Big review tomorrow. Dinner at 9?”
        </Text>
      </View>
      <Card>
        <Heading>Your status</Heading>
        {state.myMood && (
          <Small>
            Now: {state.myMood.emoji} {state.myMood.label}
          </Small>
        )}
        <Chips>
          {moods.map((m) => (
            <Chip
              key={m.label}
              label={`${m.emoji} ${m.label}`}
              selected={state.myMood?.label === m.label}
              onPress={() =>
                update((s) => ({ ...s, myMood: { ...m, at: new Date().toISOString() } }))
              }
            />
          ))}
        </Chips>
        <Field label="Or write your own" value={custom} onChangeText={setCustom} maxLength={60} />
        <Button
          label="Set"
          disabled={!custom.trim()}
          onPress={() => {
            update((s) => ({
              ...s,
              myMood: { emoji: "✎", label: custom.trim(), at: new Date().toISOString() },
            }));
            setCustom("");
          }}
        />
        {state.myMood && (
          <Button
            label="Clear"
            variant="quiet"
            onPress={() => update((s) => ({ ...s, myMood: null }))}
          />
        )}
      </Card>
    </PreviewScreen>
  );
}

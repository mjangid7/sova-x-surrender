import { useState } from "react";
import { ActivityIndicator, Text } from "react-native";
import { colors, font } from "@/lib/theme";
import { lenses, wisdom } from "@/preview/content";
import { Body, Button, Choice, Field, Small } from "@/components/ui";
import { Callout, PreviewScreen, useThinking } from "@/preview/ui";

/**
 * Wisdom lenses: the coach answers in the spirit of a tradition. True Stoic's philosopher
 * personas, kept in a safer form: clearly a lens, never the real person, quotes only from
 * the verified list.
 */
export default function Lenses() {
  const [lensId, setLensId] = useState<string>(lenses[0].id);
  const [text, setText] = useState(
    "My partner comes home from work and goes straight to the phone. I feel ignored.",
  );
  const [phase, run, reset] = useThinking();
  const lens = lenses.find((l) => l.id === lensId) ?? lenses[0];
  const quote = wisdom.find((w) => w.id === lens.wisdomId);
  return (
    <PreviewScreen
      title="Wisdom lenses"
      who="private"
      intro="See your situation through a tradition. The coach speaks for the idea, not as the person."
    >
      {lenses.map((l) => (
        <Choice
          key={l.id}
          label={l.name}
          detail={l.detail}
          selected={l.id === lensId}
          onPress={() => {
            setLensId(l.id);
            reset();
          }}
        />
      ))}
      <Field label="What's happening" value={text} onChangeText={setText} multiline />
      <Button
        label={`Look through the ${lens.name.toLowerCase()}`}
        onPress={run}
        disabled={!text.trim()}
      />
      {phase === "thinking" && <ActivityIndicator color={colors.primary} />}
      {phase === "done" && (
        <>
          {quote && (
            <Callout title={`${quote.source} · from the verified list`}>
              <Text style={{ fontFamily: font.headingBold, fontSize: 17, color: colors.text }}>
                “{quote.text}”
              </Text>
            </Callout>
          )}
          <Callout title={lens.name} color={colors.accent}>
            <Body>{lens.reply}</Body>
          </Callout>
          <Small>A lens is one way of seeing. You decide what fits your life.</Small>
        </>
      )}
    </PreviewScreen>
  );
}

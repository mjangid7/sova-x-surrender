import { useState } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { Body, Button, Card, Field, Heading, Small } from "@/components/ui";
import { colors, font, space } from "@/lib/theme";
import { clarityPresets, claritySample, wisdom } from "@/preview/content";
import { Callout, Chip, Chips, PreviewScreen, useThinking } from "@/preview/ui";

/** The dichotomy of control (Stoic Says): what's yours, what isn't, and a plan. */
export default function Clarity() {
  const [text, setText] = useState("");
  const [phase, run] = useThinking();
  const quote = wisdom.find((w) => w.id === claritySample.wisdomId);
  return (
    <PreviewScreen
      title="What can I control?"
      who="private"
      intro="Pick a common one or write your own."
    >
      <Chips>
        {clarityPresets.map((p) => (
          <Chip key={p} label={p} selected={text === p} onPress={() => setText(p)} />
        ))}
      </Chips>
      <Field label="What's on your mind" value={text} onChangeText={setText} multiline />
      <Button label="Get clarity" onPress={run} disabled={!text.trim() || phase === "thinking"} />
      {phase === "thinking" && <ActivityIndicator color={colors.primary} />}
      {phase === "done" && (
        <>
          <Small>You said</Small>
          <Body>{claritySample.echo}</Body>
          {quote && (
            <Callout title={quote.source}>
              <Text style={{ fontFamily: font.headingBold, fontSize: 17, color: colors.text }}>
                “{quote.text}”
              </Text>
            </Callout>
          )}
          <View style={{ flexDirection: "row", gap: space.md }}>
            <View style={{ flex: 1 }}>
              <Card>
                <Heading>In your hands</Heading>
                {claritySample.control.map((c) => (
                  <Small key={c}>✓ {c}</Small>
                ))}
              </Card>
            </View>
            <View style={{ flex: 1 }}>
              <Card>
                <Heading>Not yours</Heading>
                {claritySample.notControl.map((c) => (
                  <Small key={c}>– {c}</Small>
                ))}
              </Card>
            </View>
          </View>
          <Heading>Your plan</Heading>
          {claritySample.plan.map((p, i) => (
            <Body key={p}>
              {i + 1}. {p}
            </Body>
          ))}
        </>
      )}
    </PreviewScreen>
  );
}

import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { Body, Button, Field, Heading, Small } from "@/components/ui";
import { colors, font, radius } from "@/lib/theme";
import { today } from "@/lib/dates";
import { desiredFeelings, emotions } from "@/preview/content";
import { usePreview } from "@/preview/store";
import { Callout, Chip, Chips, PreviewScreen } from "@/preview/ui";

const BREATH = [
  { label: "Breathe in", secs: 4 },
  { label: "Hold", secs: 4 },
  { label: "Breathe out", secs: 6 },
];

/** Five steps to regulate before reacting (HowMe): name, breathe, unpack, reframe, purpose. */
export default function Calm() {
  const { update } = usePreview();
  const [step, setStep] = useState(0);
  const [emotion, setEmotion] = useState<string | null>(null);
  const [feeling, setFeeling] = useState("");
  const [want, setWant] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const chosen = emotions.find((e) => e.id === emotion);

  useEffect(() => {
    if (step !== 1) return;
    const timer = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(timer);
  }, [step]);
  const cycle = BREATH.reduce((n, b) => n + b.secs, 0);
  let within = tick % cycle;
  const phase = BREATH.find((b) => (within -= b.secs) < 0) ?? BREATH[0];
  const rounds = Math.floor(tick / cycle);

  function save() {
    if (!chosen) return;
    update((s) => ({
      ...s,
      emotions: [
        { id: `e${Date.now()}`, day: today(), emotion: chosen.name, feeling, want: want ?? "" },
        ...s.emotions,
      ],
    }));
    router.replace("/grow/feelings");
  }

  return (
    <PreviewScreen title="Calm down" who="private" steps={{ current: step + 1, total: 5 }}>
      {step === 0 && (
        <>
          <Heading>What's strongest right now?</Heading>
          <Chips>
            {emotions.map((e) => (
              <Chip
                key={e.id}
                label={e.name}
                selected={emotion === e.id}
                onPress={() => setEmotion(e.id)}
              />
            ))}
          </Chips>
          <Button label="Next" onPress={() => setStep(1)} disabled={!emotion} />
        </>
      )}
      {step === 1 && (
        <>
          <Heading>Settle your body first</Heading>
          <View
            accessible
            accessibilityLiveRegion="polite"
            accessibilityLabel={phase?.label}
            style={{
              alignSelf: "center",
              width: 180,
              height: 180,
              borderRadius: radius.pill,
              backgroundColor:
                phase?.label === "Breathe out"
                  ? colors.alignedBackground
                  : colors.toDiscussBackground,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Text style={{ fontFamily: font.heading, fontSize: 22, color: colors.text }}>
              {phase?.label}
            </Text>
          </View>
          <Small>Round {rounds + 1}. Three rounds is enough.</Small>
          <Button
            label={rounds >= 2 ? "Next" : "Skip"}
            variant={rounds >= 2 ? "primary" : "quiet"}
            onPress={() => setStep(2)}
          />
        </>
      )}
      {step === 2 && (
        <>
          <Heading>What am I actually feeling?</Heading>
          <Field
            label="In your own words, what's underneath"
            value={feeling}
            onChangeText={setFeeling}
            multiline
          />
          <Button label="Next" onPress={() => setStep(3)} disabled={!feeling.trim()} />
        </>
      )}
      {step === 3 && (
        <>
          <Heading>How do I want to feel?</Heading>
          <Chips>
            {desiredFeelings.map((f) => (
              <Chip key={f} label={f} selected={want === f} onPress={() => setWant(f)} />
            ))}
          </Chips>
          <Button label="Next" onPress={() => setStep(4)} disabled={!want} />
        </>
      )}
      {step === 4 && chosen && (
        <>
          <Heading>What is this {chosen.name.toLowerCase()} for?</Heading>
          <Callout title="Emotions are signals, not faults">
            <Body>{chosen.forWhat}</Body>
          </Callout>
          <Body muted>
            You went from “{chosen.name}” toward “{want}”. If you still want to talk to your
            partner, the coach can help you find the first sentence.
          </Body>
          <Button label="Save to my feelings diary" onPress={save} />
          <Button
            label="Talk to the coach"
            variant="quiet"
            onPress={() => router.replace("/coach")}
          />
        </>
      )}
    </PreviewScreen>
  );
}

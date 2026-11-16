import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, Text } from "react-native";
import { Body, Button, Heading, Small } from "@/components/ui";
import { colors, font, radius } from "@/lib/theme";
import { ventSample } from "@/preview/content";
import { Callout, PreviewScreen } from "@/preview/ui";
import { Icon } from "@/components/icons";

/** Talk it out: spoken venting turned into calm talking points (Rezon, Path's voice check-in). */
export default function Vent() {
  const [state, setState] = useState<"idle" | "recording" | "done">("idle");
  const [secs, setSecs] = useState(0);
  useEffect(() => {
    if (state !== "recording") return;
    const timer = setInterval(() => setSecs((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [state]);

  return (
    <PreviewScreen
      title="Talk it out"
      who="private"
      intro="Say it the way it comes out. The audio is turned into text and then deleted. Nothing is shared."
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={state === "recording" ? "Stop" : "Start talking"}
        onPress={() => {
          if (state === "recording") setState("done");
          else {
            setSecs(0);
            setState("recording");
          }
        }}
        style={{
          alignSelf: "center",
          width: 140,
          height: 140,
          borderRadius: radius.pill,
          backgroundColor: state === "recording" ? colors.primary : colors.surface,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Icon
          name={state === "recording" ? "stop" : "mic"}
          size={40}
          color={state === "recording" ? colors.onPrimary : colors.primary}
        />
        <Text
          style={{
            fontFamily: font.bodySemibold,
            color: state === "recording" ? colors.onPrimary : colors.primary,
          }}
        >
          {state === "recording" ? `0:${String(secs).padStart(2, "0")} · Stop` : "Tap to talk"}
        </Text>
      </Pressable>
      {state === "done" && (
        <>
          <Small>What you said (sample)</Small>
          <Body muted>“{ventSample.transcript}”</Body>
          <Heading>Your talking points</Heading>
          <Callout>
            {ventSample.points.map((p, i) => (
              <Body key={p}>
                {i + 1}. {p}
              </Body>
            ))}
          </Callout>
          <Button label="Use these to prepare a topic" onPress={() => router.push("/us/intake")} />
          <Button label="Keep them private" variant="quiet" onPress={() => router.back()} />
        </>
      )}
    </PreviewScreen>
  );
}

import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { Body, Button, Card, Heading, Small } from "@/components/ui";
import { colors, font, radius, space } from "@/lib/theme";
import { PARTNER, voiceScript } from "@/preview/content";
import { Callout, PreviewScreen } from "@/preview/ui";
import { Icon } from "@/components/icons";

/** A live voice session on two phones with one mediator who takes no sides (Coupla). */
export default function Voice() {
  const [stage, setStage] = useState<"invite" | "waiting" | "live" | "done">("invite");
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (stage === "waiting") {
      const timer = setTimeout(() => setStage("live"), 2000);
      return () => clearTimeout(timer);
    }
    if (stage === "live" && shown < voiceScript.length) {
      const timer = setTimeout(() => setShown((n) => n + 1), 1800);
      return () => clearTimeout(timer);
    }
  }, [stage, shown]);
  const current = voiceScript[shown - 1];
  const speaking = stage === "live" ? (current?.who ?? "Mediator") : null;

  return (
    <PreviewScreen
      title="Voice session"
      who="shared"
      intro="Your phone, her phone, one mediator. Say it instead of typing it."
    >
      {stage === "invite" && (
        <>
          <Card>
            <Heading>Weekends just for us</Heading>
            <Small>Topic · step 2 of 5</Small>
            <Body>
              Each of you joins from your own phone. You take turns: the mic opens for one person at
              a time.
            </Body>
          </Card>
          <Button label={`Call ${PARTNER} into the session`} onPress={() => setStage("waiting")} />
        </>
      )}
      {stage === "waiting" && <Body muted>Waiting for {PARTNER} to join on her phone…</Body>}
      {(stage === "live" || stage === "done") && (
        <>
          <View style={{ flexDirection: "row", gap: space.md }}>
            {["You", PARTNER, "Mediator"].map((who) => (
              <View
                key={who}
                style={{
                  flex: 1,
                  alignItems: "center",
                  padding: space.md,
                  borderRadius: radius.lg,
                  backgroundColor: speaking === who ? colors.primary : colors.surface,
                }}
              >
                <Icon
                  name={who === "Mediator" ? "sparkle" : "mic"}
                  size={22}
                  color={speaking === who ? colors.onPrimary : colors.primary}
                />
                <Text
                  style={{
                    fontFamily: font.bodySemibold,
                    fontSize: 13,
                    color: speaking === who ? colors.surface : colors.text,
                  }}
                >
                  {who}
                </Text>
                <Text
                  style={{
                    fontFamily: font.body,
                    fontSize: 11,
                    color: speaking === who ? colors.surface : colors.textSecondary,
                  }}
                >
                  {speaking === who ? "speaking" : who === "Mediator" ? "listening" : "mic closed"}
                </Text>
              </View>
            ))}
          </View>
          {voiceScript.slice(0, shown).map((l, i) => (
            <Card key={i}>
              <Small>{l.who}</Small>
              <Body>{l.text}</Body>
            </Card>
          ))}
          {stage === "live" ? (
            <Button label="End session" variant="quiet" onPress={() => setStage("done")} />
          ) : (
            <Callout title="Session complete · takeaways saved to the topic">
              <Body>• You both want time together and care about family.</Body>
              <Body>• Option on the table: one Sunday a month just for the two of you.</Body>
            </Callout>
          )}
        </>
      )}
    </PreviewScreen>
  );
}

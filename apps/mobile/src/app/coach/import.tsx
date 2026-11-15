import { View } from "react-native";
import { Body, Button, Card, Heading, Small } from "@/components/ui";
import { colors, space } from "@/lib/theme";
import { importSample } from "@/preview/content";
import { tagsFor, temperatureOf, temperatureText } from "@/preview/cooling";
import { Callout, PreviewScreen, Tag, useThinking } from "@/preview/ui";

/** Read a pasted or screenshotted chat turn by turn (Resolve): patterns, temperature, repair. */
export default function ImportChat() {
  const [phase, run] = useThinking(1100);
  const all = importSample.map((l) => l.text).join(" ");
  const temp = temperatureText[temperatureOf(all + "!!")];
  return (
    <PreviewScreen
      title="Read a chat"
      who="private"
      intro="Paste a conversation or add a screenshot. Only you see the reading. Nothing is sent to anyone."
    >
      <Card>
        <Small>Pasted from WhatsApp (sample)</Small>
        {importSample.map((l, i) => (
          <View key={i} style={{ gap: 4, paddingVertical: 4 }}>
            <Body>
              <Body muted>{l.who}: </Body>
              {l.text}
            </Body>
            {phase === "done" && (
              <View style={{ flexDirection: "row", gap: space.xs, flexWrap: "wrap" }}>
                {tagsFor(l.text).map((t) => (
                  <Tag key={t.id} text={t.label} />
                ))}
              </View>
            )}
          </View>
        ))}
      </Card>
      {phase !== "done" ? (
        <Button label="Read this conversation" onPress={run} busy={phase === "thinking"} />
      ) : (
        <>
          <Callout title="Temperature" color={temp.color}>
            <Body>
              {temp.label}. {temp.detail}
            </Body>
          </Callout>
          <Heading>What happened</Heading>
          <Body>
            Meera asked for a small thing: a call when you're late. “Big deal out of nothing” told
            her the feeling didn't count, so she escalated to “you never care”. “Whatever” then
            closed the door. Each line made sense to its writer and made the next one worse.
          </Body>
          <Callout title="A repair you could send now" color={colors.aligned}>
            <Body>
              “I brushed you off earlier and that wasn't fair. You asked for something simple. I'll
              call when I'm running late. Can we talk tonight?”
            </Body>
          </Callout>
        </>
      )}
    </PreviewScreen>
  );
}

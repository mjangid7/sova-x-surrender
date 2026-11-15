import { ActivityIndicator, View } from "react-native";
import { useEffect } from "react";
import { Body, Button, Card, Heading, Small } from "@/components/ui";
import { colors, space } from "@/lib/theme";
import { shareText } from "@/lib/share";
import { replySample } from "@/preview/content";
import { temperatureText } from "@/preview/cooling";
import { Callout, PreviewScreen, Tag, useThinking } from "@/preview/ui";

/**
 * Help replying to a message from another app. Resolve's keyboard extension, kept in a safer
 * form: the member shares one message into Surrender instead of a keyboard reading everything.
 */
export default function Reply() {
  const [phase, run] = useThinking(1000);
  // Opens as if a message had just been shared in.
  useEffect(() => run(), []);
  const temp = temperatureText[replySample.temperature];
  return (
    <PreviewScreen
      title="Help me reply"
      who="private"
      intro="In the app, share any message from WhatsApp or SMS to Surrender. This shows a sample."
    >
      <Card>
        <Small>Shared from {replySample.from}</Small>
        <Body>“{replySample.text}”</Body>
        <View style={{ flexDirection: "row", gap: space.sm }}>
          <Tag text={`Temperature: ${temp.label}`} />
        </View>
      </Card>
      {phase !== "done" ? (
        <ActivityIndicator color={colors.primary} />
      ) : (
        <>
          <Callout title="What she may be feeling">
            <Body>{replySample.feeling}</Body>
          </Callout>
          <Heading>Three ways to reply</Heading>
          {replySample.replies.map((r) => (
            <Card key={r.kind}>
              <Small>{r.kind}</Small>
              <Body>{r.text}</Body>
              <Button label="Copy" variant="quiet" onPress={() => void shareText(r.text)} />
            </Card>
          ))}
          <Small>Edit before you send. The best reply is the one in your own words.</Small>
        </>
      )}
    </PreviewScreen>
  );
}

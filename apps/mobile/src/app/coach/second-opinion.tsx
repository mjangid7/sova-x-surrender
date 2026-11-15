import { router } from "expo-router";
import { useState } from "react";
import { ActivityIndicator } from "react-native";
import { Body, Button, Field, Heading } from "@/components/ui";
import { colors } from "@/lib/theme";
import { secondOpinionSample } from "@/preview/content";
import { Callout, PreviewScreen, useThinking } from "@/preview/ui";

/**
 * A second opinion on a big decision, from three perspectives (Unium's council, kept in a
 * safer form: one AI provider answering from several points of view).
 */
export default function SecondOpinion() {
  const [question, setQuestion] = useState(secondOpinionSample.question);
  const [phase, run] = useThinking(1200);
  return (
    <PreviewScreen
      title="Second opinion"
      who="private"
      intro="For a big decision: the coach answers from three points of view, then says where they agree."
    >
      <Field label="Your question" value={question} onChangeText={setQuestion} multiline />
      <Button
        label="Ask for three views"
        onPress={run}
        disabled={!question.trim() || phase === "thinking"}
      />
      {phase === "thinking" && <ActivityIndicator color={colors.primary} />}
      {phase === "done" && (
        <>
          {secondOpinionSample.views.map((v, i) => (
            <Callout
              key={v.who}
              title={v.who}
              color={[colors.primary, colors.accent, colors.aligned][i]}
            >
              <Body>{v.text}</Body>
            </Callout>
          ))}
          <Heading>Where they agree</Heading>
          <Body>{secondOpinionSample.common}</Body>
          <Callout title="One next step">
            <Body>{secondOpinionSample.step}</Body>
          </Callout>
          <Button
            label="Prepare this topic privately"
            variant="quiet"
            onPress={() => router.push("/us/intake")}
          />
        </>
      )}
    </PreviewScreen>
  );
}

import { router } from "expo-router";
import { useState } from "react";
import { ActivityIndicator } from "react-native";
import { Body, Button, Card, Field, Heading, Small } from "@/components/ui";
import { colors } from "@/lib/theme";
import { PARTNER } from "@/preview/content";
import { rewrite, tagsFor } from "@/preview/cooling";
import { Callout, PreviewScreen, Tag, useThinking } from "@/preview/ui";

/**
 * Private intake before a topic opens (Aligned, BetweenUs). The member writes freely; only
 * the opening they approve is ever shown to their partner.
 */
export default function Intake() {
  const [what, setWhat] = useState("");
  const [feel, setFeel] = useState("");
  const [need, setNeed] = useState("");
  const [phase, run] = useThinking(1100);
  const [opening, setOpening] = useState("");
  const all = `${what} ${feel} ${need}`;
  const tags = tagsFor(all);
  return (
    <PreviewScreen
      title="Prepare privately"
      who="private"
      intro={`Write it as it is. ${PARTNER} never sees this page. You choose what to bring to the topic.`}
    >
      <Field
        label="What happened"
        value={what}
        onChangeText={setWhat}
        multiline
        placeholder="He always takes work calls at dinner"
      />
      <Field label="How I feel" value={feel} onChangeText={setFeel} multiline />
      <Field label="What I need" value={need} onChangeText={setNeed} multiline />
      <Button
        label="Help me find a calm opening"
        disabled={!what.trim()}
        onPress={() => {
          setOpening(rewrite(all));
          run();
        }}
      />
      {phase === "thinking" && <ActivityIndicator color={colors.primary} />}
      {phase === "done" && (
        <>
          {tags.length > 0 && (
            <Card>
              <Small>Worth softening before you share</Small>
              {tags.map((t) => (
                <Body key={t.id}>
                  <Tag text={t.label} /> {t.underneath}
                </Body>
              ))}
            </Card>
          )}
          <Callout title="The need underneath">
            <Body>
              {need.trim() ? need : "To feel that you matter, and that you decide things together."}
            </Body>
          </Callout>
          <Heading>Your opening</Heading>
          <Field
            label="Edit it until it sounds like you"
            value={opening}
            onChangeText={setOpening}
            multiline
          />
          <Button label="Open a topic with this" onPress={() => router.push("/us/topic/new")} />
          <Small>
            Only the opening goes into the shared topic. Your notes above stay here and are not
            stored after you leave.
          </Small>
        </>
      )}
    </PreviewScreen>
  );
}

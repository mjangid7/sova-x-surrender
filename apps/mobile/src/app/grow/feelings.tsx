import { router } from "expo-router";
import { useState } from "react";
import { Body, Button, Card, Field, Heading, Small } from "@/components/ui";
import { today } from "@/lib/dates";
import { desiredFeelings, emotions } from "@/preview/content";
import { usePreview } from "@/preview/store";
import { Chip, Chips, PreviewScreen, Tag } from "@/preview/ui";

/** The two-prompt emotion diary (HowMe): what am I feeling, and how do I want to feel? */
export default function Feelings() {
  const { state, update } = usePreview();
  const [emotion, setEmotion] = useState<string | null>(null);
  const [feeling, setFeeling] = useState("");
  const [want, setWant] = useState<string | null>(null);
  return (
    <PreviewScreen title="Feelings diary" who="private">
      <Card>
        <Heading>What am I actually feeling right now?</Heading>
        <Chips>
          {emotions.map((e) => (
            <Chip
              key={e.id}
              label={e.name}
              selected={emotion === e.name}
              onPress={() => setEmotion(e.name)}
            />
          ))}
        </Chips>
        <Field label="In a sentence" value={feeling} onChangeText={setFeeling} multiline />
        <Heading>How do I want to feel?</Heading>
        <Chips>
          {desiredFeelings.map((f) => (
            <Chip key={f} label={f} selected={want === f} onPress={() => setWant(f)} />
          ))}
        </Chips>
        <Button
          label="Save entry"
          disabled={!emotion || !feeling.trim() || !want}
          onPress={() => {
            update((s) => ({
              ...s,
              emotions: [
                {
                  id: `e${Date.now()}`,
                  day: today(),
                  emotion: emotion ?? "",
                  feeling,
                  want: want ?? "",
                },
                ...s.emotions,
              ],
            }));
            setEmotion(null);
            setFeeling("");
            setWant(null);
          }}
        />
        <Button
          label="Too strong to write? Calm down first"
          variant="quiet"
          onPress={() => router.push("/coach/calm")}
        />
      </Card>
      <Heading>Your entries</Heading>
      {state.emotions.map((e) => (
        <Card key={e.id}>
          <Small>
            {new Date(`${e.day}T00:00:00`).toLocaleDateString("en-IN", {
              day: "numeric",
              month: "short",
            })}
          </Small>
          <Tag text={`${e.emotion} → ${e.want}`} />
          <Body>{e.feeling}</Body>
        </Card>
      ))}
    </PreviewScreen>
  );
}

import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Body, Button, Card, Field, Heading, Small } from "@/components/ui";
import { colors } from "@/lib/theme";
import { usePreview } from "@/preview/store";
import { Callout, PreviewScreen, Tag } from "@/preview/ui";

/** One circle's daily question, locked until every member has replied (Closer). */
export default function CircleScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { state, update } = usePreview();
  const circle = state.circles.find((c) => c.id === id);
  const [answer, setAnswer] = useState("");
  if (!circle) return <PreviewScreen title="Circle not found">{null}</PreviewScreen>;
  const mine = circle.answers.You ?? null;
  const waiting = circle.members.filter((m) => !circle.answers[m]);
  const open = !!mine && waiting.length === 0;

  const setAnswers = (answers: Record<string, string | null>) =>
    update((s) => ({
      ...s,
      circles: s.circles.map((c) =>
        c.id === circle.id ? { ...c, answers: { ...c.answers, ...answers } } : c,
      ),
    }));

  return (
    <PreviewScreen title={circle.name} who="circle" intro={`You, ${circle.members.join(", ")}`}>
      <Card>
        <Small>Today's question</Small>
        <Heading>{circle.question}</Heading>
        <Tag
          text={`${circle.members.length + 1 - waiting.length - (mine ? 0 : 1)} of ${circle.members.length + 1} answered`}
        />
        {!mine ? (
          <>
            <Field label="Your answer" value={answer} onChangeText={setAnswer} multiline />
            <Button
              label="Lock in"
              disabled={!answer.trim()}
              onPress={() => setAnswers({ You: answer.trim() })}
            />
          </>
        ) : !open ? (
          <>
            <Small>
              Locked. Waiting for {waiting.join(", ")}. Everyone is notified when it opens.
            </Small>
            <Button
              label={`Demo: ${waiting[0]} answers`}
              variant="quiet"
              onPress={() =>
                setAnswers({
                  [waiting[0] ?? ""]:
                    "We always ate dinner together, even when it was late. I want that back.",
                })
              }
            />
          </>
        ) : null}
      </Card>
      {open && (
        <>
          <Callout title="You">
            <Body>{mine}</Body>
          </Callout>
          {circle.members.map((m) => (
            <Callout key={m} title={m} color={colors.accent}>
              <Body>{circle.answers[m]}</Body>
            </Callout>
          ))}
        </>
      )}
    </PreviewScreen>
  );
}

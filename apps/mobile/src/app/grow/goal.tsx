import { useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { Body, Button, Card, Field, Heading, Small } from "@/components/ui";
import { colors, font, space } from "@/lib/theme";
import { dayOffset, daysBetween, today } from "@/preview/content";
import { usePreview } from "@/preview/store";
import { Callout, PreviewScreen } from "@/preview/ui";

const replies = {
  yes: "That's another yes. Notice what made it easier today, maybe the phone in the other room? Keep that.",
  no: "Thank you for being honest. One missed day doesn't undo the others. What got in the way, and what's one change for tomorrow?",
};

/** A 21-day yes-or-no goal with a coach reply to every check-in (FitGether). */
export default function Goal() {
  const { answer } = useLocalSearchParams<{ answer?: string }>();
  const { state, update } = usePreview();
  const [target, setTarget] = useState("");
  const goal = state.goal;
  const todayAnswer = goal?.answers[today()];

  function record(value: boolean) {
    update((s) =>
      s.goal
        ? {
            ...s,
            goal: { ...s.goal, answers: { ...s.goal.answers, [today()]: value } },
            practiceDays: [...new Set([...s.practiceDays, today()])],
          }
        : s,
    );
  }
  useEffect(() => {
    if (answer === "yes" || answer === "no") record(answer === "yes");
    // Record an answer passed from Today once.
  }, [answer]);

  if (!goal) {
    return (
      <PreviewScreen
        title="21-day goal"
        who="private"
        intro="One target you can answer yes or no to on day 21."
      >
        <Field
          label="Write it as a yes-or-no question"
          value={target}
          onChangeText={setTarget}
          placeholder="Did I listen without interrupting today?"
        />
        <Button
          label="Start 21 days"
          disabled={!target.trim()}
          onPress={() =>
            update((s) => ({ ...s, goal: { target: target.trim(), start: today(), answers: {} } }))
          }
        />
      </PreviewScreen>
    );
  }

  const day = daysBetween(goal.start, today()) + 1;
  const yes = Object.values(goal.answers).filter(Boolean).length;
  return (
    <PreviewScreen
      title="21-day goal"
      who="private"
      intro={`Day ${Math.min(day, 21)} of 21 · ${yes} yes so far`}
    >
      <Card>
        <Heading>{goal.target}</Heading>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
          {Array.from({ length: 21 }, (_, i) => {
            const d = dayOffset(i, goal.start);
            const v = goal.answers[d];
            return (
              <View
                key={d}
                accessible
                accessibilityLabel={`Day ${i + 1}: ${v === undefined ? "no answer" : v ? "yes" : "no"}`}
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 8,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor:
                    v === undefined
                      ? colors.ground
                      : v
                        ? colors.aligned
                        : colors.toDiscussBackground,
                }}
              >
                <Text
                  style={{
                    fontFamily: font.bodySemibold,
                    fontSize: 12,
                    color: v ? colors.surface : colors.text,
                  }}
                >
                  {i + 1}
                </Text>
              </View>
            );
          })}
        </View>
      </Card>
      {todayAnswer === undefined ? (
        <View style={{ flexDirection: "row", gap: space.sm }}>
          <View style={{ flex: 1 }}>
            <Button label="Yes" onPress={() => record(true)} />
          </View>
          <View style={{ flex: 1 }}>
            <Button label="Not today" variant="quiet" onPress={() => record(false)} />
          </View>
        </View>
      ) : (
        <Callout title="Coach · replies to every check-in, day or night">
          <Body>{todayAnswer ? replies.yes : replies.no}</Body>
        </Callout>
      )}
      <Small>
        On day 21 you answer once more: did you do it? Then choose to keep it, change it or start a
        new one.
      </Small>
      <Button
        label="Start a different goal"
        variant="quiet"
        onPress={() => update((s) => ({ ...s, goal: null }))}
      />
    </PreviewScreen>
  );
}

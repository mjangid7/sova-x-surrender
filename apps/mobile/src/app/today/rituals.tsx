import { router } from "expo-router";
import { Pressable, Text, View } from "react-native";
import { Body, Button, Card, Heading, Small } from "@/components/ui";
import { colors, space } from "@/lib/theme";
import { dayOffset, today } from "@/lib/dates";
import { defaultRituals, milestones } from "@/preview/content";
import { usePreview } from "@/preview/store";
import { Heatmap, PreviewScreen, Tag, forgivingStreak } from "@/preview/ui";

/** Morning and evening rituals with a forgiving streak (Renew, Virtus, Daily Quotes). */
export default function Rituals() {
  const { state, update } = usePreview();
  const done = state.ritualsDone[today()] ?? [];
  const streak = forgivingStreak(state.practiceDays);
  const last30 = Array.from({ length: 30 }, (_, i) => dayOffset(-i));
  const practiced = last30.filter((d) => state.practiceDays.includes(d)).length;
  const next = milestones.find((m) => m.days > streak.days);

  function toggle(id: string) {
    update((s) => {
      const list = s.ritualsDone[today()] ?? [];
      const nextList = list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
      const days = new Set(s.practiceDays);
      if (nextList.length) days.add(today());
      return {
        ...s,
        ritualsDone: { ...s.ritualsDone, [today()]: nextList },
        practiceDays: [...days],
      };
    });
  }

  return (
    <PreviewScreen
      title="Rituals and progress"
      who="private"
      intro="Small, daily and forgiving. Skipping or swapping one item never breaks your streak."
    >
      {(["am", "pm"] as const).map((time) => (
        <Card key={time}>
          <Heading>{time === "am" ? "Morning" : "Evening"}</Heading>
          {defaultRituals
            .filter((r) => r.time === time)
            .map((r) => {
              const on = done.includes(r.id);
              return (
                <Pressable
                  key={r.id}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: on }}
                  onPress={() => toggle(r.id)}
                  style={{
                    flexDirection: "row",
                    gap: space.md,
                    alignItems: "center",
                    paddingVertical: 6,
                  }}
                >
                  <Text style={{ fontSize: 18, color: on ? colors.aligned : colors.textSecondary }}>
                    {on ? "●" : "○"}
                  </Text>
                  <Body muted={on}>{r.label}</Body>
                </Pressable>
              );
            })}
        </Card>
      ))}

      <Card>
        <Heading>{streak.days}-day streak</Heading>
        <Small>
          {practiced} of the last 30 days · {streak.restUsed} rest day
          {streak.restUsed === 1 ? "" : "s"} used. One missed day a week is a rest day, not a broken
          streak.
        </Small>
        <Heatmap days={state.practiceDays} weeks={18} />
        {next && (
          <View style={{ flexDirection: "row", gap: space.sm, alignItems: "center" }}>
            <Tag text={`Next: ${next.name}`} tone="aligned" />
            <Small>
              {next.days - streak.days} day{next.days - streak.days === 1 ? "" : "s"} to go
            </Small>
          </View>
        )}
      </Card>

      <Button
        label="Which rituals actually help?"
        variant="quiet"
        onPress={() => router.push("/grow/insights")}
      />
      <Button label="Milestones" variant="quiet" onPress={() => router.push("/grow/milestones")} />
    </PreviewScreen>
  );
}

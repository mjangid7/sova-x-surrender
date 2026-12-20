import { Text, View } from "react-native";
import { Card, Heading, Small } from "@/components/ui";
import { colors, font, space } from "@/lib/theme";
import { milestones } from "@/preview/content";
import { usePreview } from "@/preview/store";
import { Heatmap, PreviewScreen, forgivingStreak } from "@/preview/ui";

/** Quiet milestones and a year of practice (Daily Quotes' 365-day ladder, Virtus' heatmap). */
export default function Milestones() {
  const { state } = usePreview();
  const streak = forgivingStreak(state.practiceDays).days;
  const total = state.practiceDays.length;
  return (
    <PreviewScreen
      title="Milestones"
      who="private"
      intro={`${total} days of practice in all · ${streak}-day streak now`}
    >
      {milestones.map((m) => {
        const reached = total >= m.days;
        return (
          <Card key={m.days}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
              <Text style={{ fontSize: 26, color: reached ? colors.accent : colors.ground }}>
                ★
              </Text>
              <View style={{ flex: 1 }}>
                <Heading>{m.name}</Heading>
                <Small>
                  {reached
                    ? `Reached · ${m.days} days of practice`
                    : `${m.days - total} days to go`}
                </Small>
              </View>
              <Text style={{ fontFamily: font.bodySemibold, color: colors.textSecondary }}>
                {m.days}
              </Text>
            </View>
          </Card>
        );
      })}
      <Heading>Your year</Heading>
      <Heatmap days={state.practiceDays} weeks={22} />
    </PreviewScreen>
  );
}

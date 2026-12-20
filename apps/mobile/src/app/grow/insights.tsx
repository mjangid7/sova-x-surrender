import { Text, View } from "react-native";
import { Body, Card, Heading, Small } from "@/components/ui";
import { colors, font, space } from "@/lib/theme";
import { Bar, ToolScreen } from "@/components/tool-screen";

const rows = [
  { habit: "Evening walk, no phone", with: 6.8, without: 5.4, days: 41 },
  { habit: "Phones away at dinner", with: 6.4, without: 5.2, days: 33 },
  { habit: "Good-morning note", with: 6.1, without: 5.7, days: 52 },
  { habit: "Nightly review", with: 5.9, without: 5.8, days: 19 },
];

/** Before and after (Renew): which rituals line up with better days, from your own check-ins. */
export default function Insights() {
  return (
    <ToolScreen
      title="What's working"
      who="private"
      intro="Your check-in mood (out of 10) on days you did each ritual, against days you didn't. Sample: last 90 days."
    >
      {rows.map((r) => {
        const lift = Math.round((r.with - r.without) * 10) / 10;
        return (
          <Card key={r.habit}>
            <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
              <Heading>{r.habit}</Heading>
              <Text
                style={{
                  fontFamily: font.heading,
                  fontSize: 18,
                  color: lift >= 1 ? colors.aligned : colors.textSecondary,
                }}
              >
                {lift > 0 ? "+" : ""}
                {lift}
              </Text>
            </View>
            <Small>
              {r.without} → {r.with} · done on {r.days} days
            </Small>
            <View style={{ gap: space.xs }}>
              <Bar
                value={r.without}
                max={10}
                color={colors.textSecondary}
                label={`Without: ${r.without}`}
              />
              <Bar value={r.with} max={10} color={colors.aligned} label={`With: ${r.with}`} />
            </View>
          </Card>
        );
      })}
      <Body muted>
        These are patterns, not proof. The evening walk shows the clearest lift, so it might be the
        one to protect on busy weeks.
      </Body>
    </ToolScreen>
  );
}

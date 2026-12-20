import { useState } from "react";
import { Text, View } from "react-native";
import { Button, Card, Field, Heading, Small } from "@/components/ui";
import { colors, font, space } from "@/lib/theme";
import { daysBetween, today } from "@/preview/content";
import { usePreview } from "@/preview/store";
import { PreviewScreen } from "@/preview/ui";

function nextOccurrence(day: string): string {
  const now = today();
  if (day >= now) return day;
  const year = Number(now.slice(0, 4));
  const thisYear = `${year}${day.slice(4)}`;
  return thisYear >= now ? thisYear : `${year + 1}${day.slice(4)}`;
}

/** Milestones and countdowns (Knowly): anniversaries come round every year. */
export default function Dates() {
  const { state, update } = usePreview();
  const [title, setTitle] = useState("");
  const [day, setDay] = useState("");
  const sorted = [...state.dates].sort((a, b) =>
    nextOccurrence(a.day) < nextOccurrence(b.day) ? -1 : 1,
  );
  return (
    <PreviewScreen title="Our dates" who="shared">
      {sorted.map((d) => {
        const next = nextOccurrence(d.day);
        const left = daysBetween(today(), next);
        const years = Number(next.slice(0, 4)) - Number(d.day.slice(0, 4));
        return (
          <Card key={d.id}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
              <View style={{ flex: 1 }}>
                <Heading>{d.title}</Heading>
                <Small>
                  {new Date(`${d.day}T00:00:00`).toLocaleDateString("en-IN", {
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  })}
                  {years > 0 ? ` · ${years} year${years === 1 ? "" : "s"}` : ""}
                </Small>
              </View>
              <Text
                style={{
                  fontFamily: font.heading,
                  fontSize: 22,
                  color: left <= 30 ? colors.primary : colors.textSecondary,
                }}
              >
                {left === 0 ? "Today" : `${left}d`}
              </Text>
            </View>
          </Card>
        );
      })}
      <Card>
        <Heading>Add a date</Heading>
        <Field label="What" value={title} onChangeText={setTitle} />
        <Field
          label="When (YYYY-MM-DD)"
          value={day}
          onChangeText={setDay}
          placeholder="2027-02-14"
        />
        <Button
          label="Add"
          disabled={!title.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(day)}
          onPress={() => {
            update((s) => ({
              ...s,
              dates: [...s.dates, { id: `d${Date.now()}`, title: title.trim(), day }],
            }));
            setTitle("");
            setDay("");
          }}
        />
      </Card>
    </PreviewScreen>
  );
}

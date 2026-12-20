import { router, useLocalSearchParams } from "expo-router";
import { ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  bandOf,
  citeSources,
  clampAge,
  MAX_AGE,
  MIN_AGE,
  yearProfileFor,
} from "@surrender/shared/engine";
import { IconButton, Kicker, Serif } from "@/components/kit";
import { Sources } from "@/components/sources";
import { Button, Glow } from "@/components/ui";
import { looks, stageInfo } from "@/lib/look";
import { useLifeStage } from "@/lib/stage";
import { colors, font, space } from "@/lib/theme";

/** Your year: what life tends to look like at this age, and what Coach focuses on. */
export default function Year() {
  const params = useLocalSearchParams<{ age?: string }>();
  const mine = useLifeStage();
  const age = clampAge(params.age ? Number(params.age) : mine.age);
  const look = looks[bandOf(age)];
  const year = yearProfileFor(age);
  const go = (a: number) => router.setParams({ age: String(a) });
  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: colors.ground }}
      edges={["top", "left", "right"]}
    >
      <Glow />
      <ScrollView
        contentContainerStyle={{ padding: space.lg, gap: space.lg, paddingBottom: space.xxl }}
      >
        <View
          style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}
        >
          <IconButton
            icon="back"
            label="Back"
            onPress={() => (router.canGoBack() ? router.back() : router.replace("/coach"))}
          />
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            {age > MIN_AGE && (
              <IconButton icon="back" label={`Age ${age - 1}`} onPress={() => go(age - 1)} />
            )}
            <Text style={{ fontFamily: font.heading, fontSize: 18, color: look.accent }}>
              {age}
            </Text>
            {age < MAX_AGE && (
              <IconButton icon="chevron" label={`Age ${age + 1}`} onPress={() => go(age + 1)} />
            )}
          </View>
        </View>
        <Kicker color={look.accent}>{`Life at ${age} · ${look.name}`}</Kicker>
        {!year ? (
          <Serif>We're still writing this year.</Serif>
        ) : (
          <>
            <Serif size={26}>{year.headline}</Serif>
            <Text style={{ fontFamily: font.body, fontSize: 16, lineHeight: 24, color: "#C9CFDA" }}>
              {year.life}
            </Text>
            <Panel title="Where you might be" color={look.accent}>
              {(Object.keys(year.stages) as (keyof typeof year.stages)[]).map((s) => (
                <View key={s} style={{ gap: 2 }}>
                  <Text
                    style={{
                      fontFamily: font.bodySemibold,
                      fontSize: 14,
                      color: s === mine.stage && age === mine.age ? look.accent : colors.text,
                    }}
                  >
                    {stageInfo[s].label}
                  </Text>
                  <Text
                    style={{
                      fontFamily: font.body,
                      fontSize: 14,
                      lineHeight: 20,
                      color: colors.textSecondary,
                    }}
                  >
                    {year.stages[s]}
                  </Text>
                </View>
              ))}
            </Panel>
            <Panel title="What people your age ask" color={look.accent2}>
              {year.asks.map((a) => (
                <Text
                  key={a}
                  style={{
                    fontFamily: font.serif,
                    fontSize: 17,
                    lineHeight: 24,
                    color: colors.text,
                  }}
                >
                  “{a}”
                </Text>
              ))}
            </Panel>
            <Panel title="Pressures" color={colors.rose}>
              {year.pressures.map((p) => (
                <Bullet key={p}>{p}</Bullet>
              ))}
            </Panel>
            <Panel title="Hopes" color={colors.jade}>
              {year.hopes.map((p) => (
                <Bullet key={p}>{p}</Bullet>
              ))}
            </Panel>
            <Panel title="What Coach works on with you" color={look.accent}>
              {year.coachFocus.map((p) => (
                <Bullet key={p}>{p}</Bullet>
              ))}
            </Panel>
            <Panel title="Good to know" color={colors.sky}>
              {year.facts.map((f) => (
                <View key={f.text} style={{ gap: 2 }}>
                  <Bullet>{f.text}</Bullet>
                  <Text
                    style={{
                      fontFamily: font.body,
                      fontSize: 11,
                      color: "#8D97A8",
                      paddingLeft: 12,
                    }}
                  >
                    {citeSources(f.sourceIds).join("; ")}
                  </Text>
                </View>
              ))}
            </Panel>
            <Sources ids={year.sourceIds} />
          </>
        )}
        <Button label="Open Coach" onPress={() => router.replace("/coach")} />
      </ScrollView>
    </SafeAreaView>
  );
}

function Panel(props: { title: string; color: string; children: React.ReactNode }) {
  return (
    <View style={{ backgroundColor: colors.surface, borderRadius: 22, padding: space.lg, gap: 10 }}>
      <Kicker color={props.color}>{props.title}</Kicker>
      {props.children}
    </View>
  );
}

function Bullet({ children }: { children: string }) {
  return (
    <Text
      style={{ fontFamily: font.body, fontSize: 15, lineHeight: 22, color: colors.text }}
    >{`• ${children}`}</Text>
  );
}

import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { FlatList, Pressable, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  engine,
  fitsCircumstance,
  forYou,
  topics,
  type Situation,
  type Stage,
  type Topic,
} from "@surrender/shared/engine";
import { IconButton, Segmented } from "@/components/kit";
import { GuideRow, QuestionCard, StageTabs, StoryRow } from "@/components/stage-feed";
import { Glow } from "@/components/ui";
import { useLifeStage } from "@/lib/stage";
import { colors, font, space } from "@/lib/theme";
import { usePreview } from "@/preview/store";

type Kind = "stories" | "questions" | "guides";

/** Everything Coach has, by stage, kind and topic: for your age, or for every age. */
export default function Library() {
  const params = useLocalSearchParams<{ kind?: Kind; stage?: Stage }>();
  const mine = useLifeStage();
  const { state } = usePreview();
  const [kind, setKind] = useState<Kind>(params.kind ?? "stories");
  const [stage, setStage] = useState<Stage>(params.stage ?? mine.stage);
  const [allAges, setAllAges] = useState(false);
  const [topic, setTopic] = useState<Topic | null>(null);
  const { look } = mine;
  const who = { situation: mine.situation, kids: mine.kids };
  type Item = {
    ages: [number, number];
    stages: Stage[];
    topic: Topic;
    id: string;
    situations?: Situation[] | undefined;
    withKids?: true | undefined;
  };
  const pick = <T extends Item>(items: T[]) =>
    (allAges
      ? items.filter((i) => i.stages.includes(stage) && fitsCircumstance(i, who))
      : forYou(items, mine.age, stage, who)
    ).filter((i) => !topic || i.topic === topic);
  const lists = {
    stories: pick(engine.stories),
    questions: pick(engine.questions),
    guides: pick(engine.guides),
  };
  const all: Item[] = engine[kind];
  const present = new Set<Topic>(
    (allAges
      ? all.filter((i) => i.stages.includes(stage) && fitsCircumstance(i, who))
      : forYou(all, mine.age, stage, who)
    ).map((i) => i.topic),
  );
  const read = new Set(state.storiesRead);
  const data: { id: string; node: React.ReactNode }[] =
    kind === "stories"
      ? lists.stories.map((s) => ({
          id: s.id,
          node: <StoryRow story={s} look={look} read={read.has(s.id)} />,
        }))
      : kind === "guides"
        ? lists.guides.map((g) => ({ id: g.id, node: <GuideRow guide={g} look={look} /> }))
        : lists.questions.map((q) => ({
            id: q.id,
            node: (
              <QuestionCard question={q} look={look} answered={!!state.reflections[q.id]} wide />
            ),
          }));
  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: colors.ground }}
      edges={["top", "left", "right"]}
    >
      <Glow />
      <FlatList
        data={data}
        keyExtractor={(i) => i.id}
        renderItem={({ item }) => <View style={{ paddingHorizontal: space.lg }}>{item.node}</View>}
        ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
        contentContainerStyle={{ paddingBottom: space.xxl }}
        ListEmptyComponent={
          <Text
            style={{
              padding: space.lg,
              fontFamily: font.body,
              fontSize: 14,
              color: colors.textSecondary,
            }}
          >
            Nothing here for this filter yet. Try every age or another topic.
          </Text>
        }
        ListHeaderComponent={
          <View style={{ padding: space.lg, gap: space.md }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
              <IconButton
                icon="back"
                label="Back"
                onPress={() => (router.canGoBack() ? router.back() : router.replace("/coach"))}
              />
              <Text style={{ fontFamily: font.heading, fontSize: 24, color: colors.text }}>
                Coach library
              </Text>
            </View>
            <Segmented<Kind>
              value={kind}
              onChange={(k) => {
                setKind(k);
                setTopic(null);
              }}
              color={look.accent}
              onColor={look.onAccent}
              options={[
                { id: "stories", label: `Stories ${lists.stories.length}` },
                { id: "questions", label: `Questions ${lists.questions.length}` },
                { id: "guides", label: `Guides ${lists.guides.length}` },
              ]}
            />
            <StageTabs value={stage} onChange={setStage} look={look} />
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
              <Chip
                label={allAges ? "Every age, 18 to 40" : `For age ${mine.age}`}
                on
                color={look.accent2}
                onPress={() => setAllAges(!allAges)}
              />
              {topics
                .filter((t) => present.has(t))
                .map((t) => (
                  <Chip
                    key={t}
                    label={t}
                    on={topic === t}
                    color={look.accent}
                    onPress={() => setTopic(topic === t ? null : t)}
                  />
                ))}
            </View>
          </View>
        }
      />
    </SafeAreaView>
  );
}

function Chip(props: { label: string; on: boolean; color: string; onPress(): void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: props.on }}
      onPress={props.onPress}
      style={{
        borderRadius: 999,
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderWidth: 1,
        borderColor: props.on ? props.color : colors.line,
        backgroundColor: props.on ? `${props.color}26` : "transparent",
      }}
    >
      <Text
        style={{
          fontFamily: font.bodySemibold,
          fontSize: 12,
          color: props.on ? colors.text : colors.textSecondary,
        }}
      >
        {props.label}
      </Text>
    </Pressable>
  );
}

import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, Text, useWindowDimensions, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Icon } from "@/components/icons";
import { IconButton, Kicker, Scene, Serif } from "@/components/kit";
import { Button } from "@/components/ui";
import { useCelebrate, useDaily } from "@/components/celebrate";
import { GuidePlan } from "@/components/guide-plan";
import { nextStory, storyById, trackOf, type Story } from "@/learn/stories";
import { useLifeStage } from "@/lib/stage";
import { colors, font, space } from "@/lib/theme";
import { ShareWithPartner } from "@/preview/chat-ui";
import { usePreview } from "@/preview/store";
import { at } from "@/lib/at";

/** A story told in a few swipeable frames, then what was really going on underneath. */
export default function StoryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const story = storyById(id ?? "");
  const [step, setStep] = useState(0);
  const { update } = usePreview();
  if (!story) return <Missing />;
  const lessonStep = story.frames.length;
  const finish = () =>
    update((s) =>
      s.storiesRead.includes(story.id) ? s : { ...s, storiesRead: [...s.storiesRead, story.id] },
    );
  return step < lessonStep ? (
    <Frames story={story} step={step} onStep={setStep} onLesson={() => setStep(lessonStep)} />
  ) : (
    <Lesson story={story} onBack={() => setStep(lessonStep - 1)} onFinish={finish} />
  );
}

function close() {
  if (router.canGoBack()) router.back();
  else router.replace("/coach");
}

function Missing() {
  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: colors.ground, padding: space.xl, gap: space.lg }}
    >
      <Serif>That story isn't here any more.</Serif>
      <Button label="Back to Coach" onPress={close} />
    </SafeAreaView>
  );
}

function Frames(props: { story: Story; step: number; onStep(n: number): void; onLesson(): void }) {
  const { story, step } = props;
  const frame = at(story.frames, step);
  const { width: screen, height } = useWindowDimensions();
  const width = Math.min(screen, 640);
  const sceneH = Math.round(Math.min(height * 0.44, 420));
  const track = trackOf(story.track);
  const last = step === story.frames.length - 1;
  const [left, right] = story.couple;
  const { look } = useLifeStage();
  const [leftColor, rightColor] = story.forStages ? look.scene : [colors.rose, colors.gold];
  return (
    <View style={{ flex: 1, backgroundColor: colors.duskDeep }}>
      <View style={{ height: sceneH }}>
        <Scene
          width={width}
          height={sceneH}
          left={leftColor}
          right={rightColor}
          prop={frame.prop}
          mood={frame.mood}
          third={frame.third ? colors.sky : undefined}
        />
        <SafeAreaView edges={["top"]} style={{ position: "absolute", left: 0, right: 0, top: 0 }}>
          <View
            style={{
              flexDirection: "row",
              gap: 4,
              paddingHorizontal: space.md,
              paddingTop: space.sm,
            }}
          >
            {story.frames.map((_, i) => (
              <View
                key={i}
                style={{
                  flex: 1,
                  height: 3,
                  borderRadius: 3,
                  backgroundColor: i <= step ? colors.text : "rgba(244,239,233,0.3)",
                }}
              />
            ))}
          </View>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              paddingLeft: space.lg,
              paddingRight: space.xs,
            }}
          >
            <Text style={{ fontFamily: font.bodySemibold, fontSize: 13, color: colors.text }}>
              {story.title.replace(/[“”]/g, "")} · {left} and {right}
            </Text>
            <IconButton icon="close" label="Close story" onPress={close} />
          </View>
        </SafeAreaView>
      </View>
      <View
        style={{
          flex: 1,
          marginTop: -28,
          backgroundColor: colors.ground,
          borderTopLeftRadius: 28,
          borderTopRightRadius: 28,
          paddingHorizontal: space.xl,
          paddingTop: space.xl,
        }}
      >
        <ScrollView contentContainerStyle={{ gap: space.md, paddingBottom: space.lg }}>
          <Kicker color={track.color}>{frame.kicker}</Kicker>
          <Serif>{frame.caption}</Serif>
          {(frame.lines ?? []).map((l, i) => {
            const mine = l.side === "right";
            return (
              <View
                key={i}
                accessible
                accessibilityLabel={`${l.who}: ${l.text}`}
                style={{
                  alignSelf: mine ? "flex-end" : "flex-start",
                  maxWidth: "82%",
                  backgroundColor: mine ? "#3A3218" : "#3E2A33",
                  borderRadius: 18,
                  borderBottomRightRadius: mine ? 6 : 18,
                  borderBottomLeftRadius: mine ? 18 : 6,
                  paddingHorizontal: 14,
                  paddingVertical: 10,
                  gap: 2,
                }}
              >
                <Text
                  style={{
                    fontFamily: font.bodySemibold,
                    fontSize: 12,
                    color: mine ? "#E9D9A8" : "#F2C9C1",
                  }}
                >
                  {l.who}
                </Text>
                <Text
                  style={{
                    fontFamily: font.body,
                    fontSize: 16,
                    lineHeight: 22,
                    color: mine ? "#F4E7BC" : "#F6D9D3",
                  }}
                >
                  {l.text}
                </Text>
              </View>
            );
          })}
        </ScrollView>
        <SafeAreaView
          edges={["bottom"]}
          style={{ flexDirection: "row", gap: space.sm, paddingBottom: space.lg }}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Previous"
            disabled={step === 0}
            onPress={() => props.onStep(step - 1)}
            style={{
              width: 52,
              height: 52,
              borderRadius: 26,
              borderWidth: 1.5,
              borderColor: colors.line,
              alignItems: "center",
              justifyContent: "center",
              opacity: step === 0 ? 0.4 : 1,
            }}
          >
            <Icon name="back" size={18} color={colors.text} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => (last ? props.onLesson() : props.onStep(step + 1))}
            style={({ pressed }) => ({
              flex: 1,
              height: 52,
              borderRadius: 26,
              backgroundColor: last ? colors.rose : colors.text,
              alignItems: "center",
              justifyContent: "center",
              opacity: pressed ? 0.85 : 1,
            })}
          >
            <Text style={{ fontFamily: font.bodySemibold, fontSize: 16, color: colors.ground }}>
              {last ? "What was really happening?" : "Next"}
            </Text>
          </Pressable>
        </SafeAreaView>
      </View>
    </View>
  );
}

function Lesson(props: { story: Story; onBack(): void; onFinish(): void }) {
  const { story } = props;
  const { lesson } = story;
  const track = trackOf(story.track);
  const next = nextStory(story);
  const { look } = useLifeStage();
  const { celebrate } = useCelebrate();
  const daily = useDaily();
  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: colors.ground }}
      edges={["top", "left", "right", "bottom"]}
    >
      <ScrollView
        contentContainerStyle={{ padding: space.lg, gap: space.lg, paddingBottom: space.xxl }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
          <IconButton icon="back" label="Back to the story" onPress={props.onBack} />
          <Kicker color={track.color}>The lesson · 1 min</Kicker>
        </View>

        <View style={{ borderRadius: 26, overflow: "hidden", backgroundColor: "#1C2A3D" }}>
          <View style={{ backgroundColor: "#2B3550", padding: space.lg, gap: 8, minHeight: 96 }}>
            <Text style={{ fontFamily: font.bodySemibold, fontSize: 12, color: "#C9D4E3" }}>
              What was said
            </Text>
            <View
              style={{
                alignSelf: "flex-start",
                backgroundColor: colors.text,
                borderRadius: 14,
                borderBottomLeftRadius: 4,
                paddingHorizontal: 12,
                paddingVertical: 8,
              }}
            >
              <Text style={{ fontFamily: font.bodySemibold, fontSize: 15, color: colors.ground }}>
                “{lesson.heard}”
              </Text>
            </View>
          </View>
          <View style={{ height: 2, backgroundColor: "#9FD3F0", opacity: 0.6 }} />
          <View style={{ padding: space.xl, alignItems: "center", gap: space.sm }}>
            <Kicker color="#9FD3F0">What it meant</Kicker>
            <Text
              style={{
                fontFamily: font.serif,
                fontSize: 22,
                lineHeight: 30,
                color: colors.text,
                textAlign: "center",
              }}
            >
              “{lesson.meant}”
            </Text>
          </View>
        </View>

        <View style={{ gap: space.xs }}>
          <Text
            style={{ fontFamily: font.heading, fontSize: 24, lineHeight: 30, color: colors.text }}
          >
            {lesson.title}
          </Text>
          <Text style={{ fontFamily: font.body, fontSize: 16, lineHeight: 23, color: "#C9CFDA" }}>
            {lesson.insight}
          </Text>
        </View>

        {lesson.fact && (
          <View style={{ flexDirection: "row", gap: space.sm }}>
            <Fact value={lesson.fact.value} text={lesson.fact.text} color={colors.jade} />
            {lesson.fact.value2 && lesson.fact.text2 && (
              <Fact value={lesson.fact.value2} text={lesson.fact.text2} color={colors.rose} />
            )}
          </View>
        )}
        {lesson.source && (
          <Text style={{ fontFamily: font.body, fontSize: 12, color: "#8D97A8", marginTop: -8 }}>
            {lesson.source}
          </Text>
        )}

        <View
          style={{
            backgroundColor: colors.surface,
            borderRadius: 22,
            padding: space.lg,
            flexDirection: "row",
            gap: space.md,
          }}
        >
          <View
            style={{
              width: 40,
              height: 40,
              borderRadius: 12,
              backgroundColor: `${colors.jade}29`,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Icon name="target" size={20} color={colors.jade} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Kicker color={colors.jade}>Try this week</Kicker>
            <Text
              style={{ fontFamily: font.body, fontSize: 15, lineHeight: 21, color: colors.text }}
            >
              {lesson.tryThis}
            </Text>
          </View>
        </View>

        {story.guide && (
          <View style={{ gap: space.sm }}>
            <Text style={{ fontFamily: font.heading, fontSize: 22, color: colors.text }}>
              If this is you
            </Text>
            <Text style={{ fontFamily: font.body, fontSize: 15, lineHeight: 22, color: "#C9CFDA" }}>
              {story.guide.short}
            </Text>
            <GuidePlan advice={story.guide} accent={look.accent} />
          </View>
        )}

        <Pressable
          accessibilityRole="button"
          onPress={() => {
            props.onFinish();
            daily.mark("story");
            router.replace({ pathname: "/practice/[id]", params: { id: story.id } });
          }}
          style={({ pressed }) => ({
            height: 54,
            borderRadius: 27,
            backgroundColor: colors.primary,
            flexDirection: "row",
            gap: 10,
            alignItems: "center",
            justifyContent: "center",
            opacity: pressed ? 0.85 : 1,
          })}
        >
          <Icon name="mic" size={20} color={colors.onPrimary} />
          <Text style={{ fontFamily: font.bodySemibold, fontSize: 16, color: colors.onPrimary }}>
            Practise it out loud
          </Text>
        </Pressable>
        <ShareWithPartner share="story" id={story.id} />
        <Button
          label="Finish story"
          variant="quiet"
          icon="check"
          onPress={() => {
            props.onFinish();
            celebrate({
              title: "Story finished",
              line: `One idea to carry today: ${lesson.title}.`,
              icon: "book",
              daily: "story",
              onDone: close,
              ...(next
                ? {
                    next: {
                      label: `Next: ${next.title.replace(/[“”]/g, "")}`,
                      onPress: () =>
                        router.replace({ pathname: "/story/[id]", params: { id: next.id } }),
                    },
                  }
                : {}),
            });
          }}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

function Fact({ value, text, color }: { value: string; text: string; color: string }) {
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: colors.surface,
        borderRadius: 20,
        padding: space.lg,
        gap: 4,
      }}
    >
      <Text style={{ fontFamily: font.heading, fontSize: 32, color }}>{value}</Text>
      <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 18, color: "#C9CFDA" }}>
        {text}
      </Text>
    </View>
  );
}

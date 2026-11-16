import { router, type Href } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, Text, useWindowDimensions, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { lessonMinutes } from "@surrender/shared";
import { CoachChat } from "@/components/coach-chat";
import { Icon, type IconName } from "@/components/icons";
import { Kicker, Orb, Ring, RowCard, Scene, Segmented, Serif } from "@/components/kit";
import { PrivateBadge, Title } from "@/components/ui";
import { stories, storiesIn, storyMinutes, tracks, trackOf, type Story } from "@/learn/stories";
import { useI18n } from "@/lib/i18n";
import { useLessonProgress, useLessons } from "@/lib/queries";
import { colors, font, space } from "@/lib/theme";
import { usePreview } from "@/preview/store";
import { at } from "@/lib/at";

type Mode = "learn" | "talk" | "practise";

/** Coach: learn through stories, talk privately, and practise hard moments out loud. */
export default function Coach() {
  const { m } = useI18n();
  const [mode, setMode] = useState<Mode>("learn");
  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: colors.ground }}
      edges={["top", "left", "right"]}
    >
      <View style={{ paddingHorizontal: space.lg, paddingTop: space.lg, gap: space.md }}>
        <View
          style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}
        >
          <Title>{m.app.coachTitle}</Title>
          <PrivateBadge label={m.me.onlyYou} />
        </View>
        <Segmented<Mode>
          value={mode}
          onChange={setMode}
          options={[
            { id: "learn", label: "Learn" },
            { id: "talk", label: "Talk" },
            { id: "practise", label: "Practise" },
          ]}
        />
      </View>
      {mode === "learn" && <Learn />}
      {mode === "talk" && <CoachChat empty={<TalkEmpty />} />}
      {mode === "practise" && <PractiseList />}
    </SafeAreaView>
  );
}

function Learn() {
  const { state } = usePreview();
  const { width } = useWindowDimensions();
  const cardW = Math.min(width, 640) - space.lg * 2;
  const read = new Set(state.storiesRead);
  const next = stories.find((s) => !read.has(s.id)) ?? at(stories, 0);
  const nextTrack = trackOf(next.track);
  const inTrack = storiesIn(next.track);
  const doneInTrack = inTrack.filter((s) => read.has(s.id)).length;
  const { data: lessons } = useLessons();
  const { data: progress } = useLessonProgress();
  const completed = new Set((progress ?? []).filter((p) => p.completedAt).map((p) => p.lessonId));
  const nextLesson = (lessons ?? []).find((l) => !completed.has(l.id));

  return (
    <ScrollView
      contentContainerStyle={{ padding: space.lg, gap: space.lg, paddingBottom: space.xxl }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Continue: ${next.title}. ${next.hook}`}
        onPress={() => router.push({ pathname: "/story/[id]", params: { id: next.id } })}
        style={({ pressed }) => ({
          borderRadius: 26,
          overflow: "hidden",
          backgroundColor: "#2B2347",
          opacity: pressed ? 0.9 : 1,
        })}
      >
        <View>
          <Scene
            width={cardW}
            height={170}
            left={colors.rose}
            right={colors.gold}
            prop={next.frames[0]?.prop}
          />
          <View
            style={{
              position: "absolute",
              left: 14,
              top: 14,
              backgroundColor: "rgba(15,20,28,0.7)",
              borderRadius: 999,
              paddingHorizontal: 10,
              paddingVertical: 4,
            }}
          >
            <Text style={{ fontFamily: font.bodySemibold, fontSize: 12, color: colors.text }}>
              {doneInTrack > 0
                ? `Continue · ${doneInTrack + 1} of ${inTrack.length}`
                : `New · ${storyMinutes(next)} min`}
            </Text>
          </View>
        </View>
        <View
          style={{ padding: space.lg, flexDirection: "row", alignItems: "center", gap: space.md }}
        >
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={{ fontFamily: font.heading, fontSize: 20, color: colors.text }}>
              {next.title}
            </Text>
            <Text style={{ fontFamily: font.body, fontSize: 13, color: "#C9C2D6" }}>
              {next.couple.join(" and ")} · {nextTrack.name}
            </Text>
            <View style={{ height: 4, borderRadius: 4, backgroundColor: "#463A63", marginTop: 8 }}>
              <View
                style={{
                  width: `${(doneInTrack / inTrack.length) * 100}%`,
                  height: 4,
                  borderRadius: 4,
                  backgroundColor: colors.rose,
                }}
              />
            </View>
          </View>
          <View
            style={{
              width: 48,
              height: 48,
              borderRadius: 24,
              backgroundColor: colors.rose,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Icon name="play" size={18} color={colors.onAccent} fill />
          </View>
        </View>
      </Pressable>

      <View
        style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" }}
      >
        <Text style={{ fontFamily: font.headingBold, fontSize: 18, color: colors.text }}>
          Tracks
        </Text>
        <Text style={{ fontFamily: font.body, fontSize: 13, color: colors.textSecondary }}>
          Story, lesson, practice
        </Text>
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
        {tracks.map((t) => {
          const list = storiesIn(t.id);
          const done = list.filter((s) => read.has(s.id)).length;
          return (
            <Pressable
              key={t.id}
              accessibilityRole="button"
              accessibilityLabel={`${t.name}. ${done} of ${list.length} stories read`}
              onPress={() => router.push({ pathname: "/learn/[track]", params: { track: t.id } })}
              style={({ pressed }) => ({
                width: (cardW - 20) / 3,
                backgroundColor: colors.surface,
                borderRadius: 18,
                padding: space.md,
                gap: 8,
                opacity: pressed ? 0.8 : 1,
              })}
            >
              <Ring value={done / list.length} size={44} width={5} color={t.color}>
                <Icon name={t.icon} size={18} color={t.color} />
              </Ring>
              <Text style={{ fontFamily: font.bodySemibold, fontSize: 14, color: colors.text }}>
                {t.name}
              </Text>
              <Text style={{ fontFamily: font.body, fontSize: 12, color: colors.textSecondary }}>
                {done ? `${done} of ${list.length}` : `${list.length} stories`}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {nextLesson && (
        <RowCard
          kicker={`Principle ${nextLesson.position} · ${lessonMinutes(nextLesson.body)} min`}
          title={nextLesson.title}
          icon="book"
          iconColor={colors.sky}
          onPress={() => router.push({ pathname: "/lesson/[id]", params: { id: nextLesson.id } })}
        />
      )}
      <RowCard
        kicker="Wisdom of the day"
        title="Old words, plain meaning"
        icon="quote"
        iconColor={colors.gold}
        onPress={() => router.push("/today/wisdom")}
      />
    </ScrollView>
  );
}

function TalkEmpty() {
  return (
    <View style={{ alignItems: "center", gap: space.lg, paddingTop: space.lg }}>
      <Orb size={140} color={colors.gold} />
      <Serif>What's on your mind?</Serif>
      <Text
        style={{
          fontFamily: font.body,
          fontSize: 14,
          color: colors.textSecondary,
          textAlign: "center",
        }}
      >
        Speak or type. Your coach remembers what matters, and only you see it.
      </Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, justifyContent: "center" }}>
        {tools.slice(0, 4).map((t) => (
          <ToolChip key={t.label} {...t} />
        ))}
      </View>
    </View>
  );
}

const tools: { icon: IconName; label: string; href: Href; color: string }[] = [
  { icon: "wind", label: "Calm down", href: "/coach/calm", color: colors.jade },
  { icon: "compass", label: "What can I control?", href: "/coach/clarity", color: colors.gold },
  { icon: "chat", label: "Help me reply", href: "/coach/reply", color: colors.rose },
  { icon: "mic", label: "Talk it out", href: "/coach/vent", color: colors.sky },
  { icon: "scale", label: "Second opinion", href: "/coach/second-opinion", color: colors.gold },
  { icon: "quote", label: "Wisdom lenses", href: "/coach/lenses", color: colors.jade },
  { icon: "photo", label: "Read a chat", href: "/coach/import", color: colors.sky },
  { icon: "shield", label: "Find a counsellor", href: "/coach/counsellors", color: colors.rose },
];

function ToolChip(props: { icon: IconName; label: string; href: Href; color: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push(props.href)}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        borderWidth: 1,
        borderColor: colors.line,
        borderRadius: 999,
        paddingHorizontal: 12,
        paddingVertical: 8,
      }}
    >
      <Icon name={props.icon} size={16} color={props.color} />
      <Text style={{ fontFamily: font.bodySemibold, fontSize: 13, color: colors.text }}>
        {props.label}
      </Text>
    </Pressable>
  );
}

function PractiseList() {
  const { state } = usePreview();
  const read = new Set(state.storiesRead);
  const practiced = new Set(state.practiced);
  // Practise what you've read first, then everything else.
  const order = [...stories].sort(
    (a, b) =>
      Number(practiced.has(a.id)) - Number(practiced.has(b.id)) ||
      Number(read.has(b.id)) - Number(read.has(a.id)),
  );
  return (
    <ScrollView
      contentContainerStyle={{ padding: space.lg, gap: space.md, paddingBottom: space.xxl }}
    >
      <Kicker>Tools for hard moments</Kicker>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {tools.map((t) => (
          <ToolChip key={t.label} {...t} />
        ))}
      </View>
      <View style={{ height: space.sm }} />
      <Kicker>Say it out loud</Kicker>
      {order.slice(0, 12).map((s) => (
        <DrillRow key={s.id} story={s} done={practiced.has(s.id)} />
      ))}
    </ScrollView>
  );
}

function DrillRow({ story, done }: { story: Story; done: boolean }) {
  const t = trackOf(story.track);
  return (
    <RowCard
      title={`“${story.practice.line}”`}
      detail={`${story.practice.skill} · ${t.name}${done ? " · practised" : ""}`}
      left={
        <View
          style={{
            width: 44,
            height: 44,
            borderRadius: 22,
            backgroundColor: t.color,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Text style={{ fontFamily: font.heading, fontSize: 16, color: colors.ground }}>
            {story.practice.as.slice(0, 1)}
          </Text>
        </View>
      }
      onPress={() => router.push({ pathname: "/practice/[id]", params: { id: story.id } })}
    />
  );
}

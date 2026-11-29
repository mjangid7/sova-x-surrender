import { router, useLocalSearchParams, type Href } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, Text, useWindowDimensions, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { lessonMinutes } from "@surrender/shared";
import { CoachChat } from "@/components/coach-chat";
import {
  AskCard,
  CoachTipCard,
  LessonRow,
  SituationCard,
  Starters,
} from "@/components/growth-card";
import { coachTip, lessonsFor, orderTools } from "@/learn/personal";
import { today } from "@/preview/content";
import { Icon, type IconName } from "@/components/icons";
import { Kicker, Orb, Ring, RowCard, Scene, Segmented, Serif } from "@/components/kit";
import { PrivateBadge, Title } from "@/components/ui";
import type { Stage } from "@surrender/shared/engine";
import {
  GuideRow,
  QuestionCard,
  SectionHead,
  StageCheckBanner,
  StageTabs,
  StoryRow,
} from "@/components/stage-feed";
import { useFeed } from "@/learn/feed";
import {
  fromEngine,
  stories,
  storiesIn,
  storyMinutes,
  tracks,
  trackOf,
  type Story,
} from "@/learn/stories";
import { stageInfo } from "@/lib/look";
import { useLifeStage } from "@/lib/stage";
import { useI18n } from "@/lib/i18n";
import { useLessonProgress, useLessons } from "@/lib/queries";
import { colors, font, space } from "@/lib/theme";
import { usePreview } from "@/preview/store";
import { at } from "@/lib/at";

type Mode = "learn" | "talk" | "practise";

/** Coach: learn through stories, talk privately, and practise hard moments out loud. */
export default function Coach() {
  const { m } = useI18n();
  const params = useLocalSearchParams<{ mode?: Mode }>();
  const [mode, setMode] = useState<Mode>(params.mode ?? "learn");
  const { look } = useLifeStage();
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
          color={look.accent}
          onColor={look.onAccent}
          options={[
            { id: "learn", label: "Learn" },
            { id: "talk", label: "Talk" },
            { id: "practise", label: "Practise" },
          ]}
        />
      </View>
      {mode === "learn" && <Learn />}
      {mode === "talk" && <CoachChat empty={(ask) => <TalkEmpty ask={ask} />} />}
      {mode === "practise" && <PractiseList />}
    </SafeAreaView>
  );
}

function Learn() {
  const { state } = usePreview();
  const { width } = useWindowDimensions();
  const cardW = Math.min(width, 640) - space.lg * 2;
  const read = new Set(state.storiesRead);
  const { age, stage, look, me } = useLifeStage();
  const feed = useFeed();
  const growth = lessonsFor(me);
  const tipId = coachTip(me, today(), state.growthTried)?.lesson.id;
  const growthRows = [
    ...growth.mine.filter((l) => l.id !== tipId).slice(0, 2),
    ...growth.everyone.filter((l) => l.id !== tipId).slice(0, me.gender ? 1 : 3),
  ];
  const asks = [...growth.mine, ...growth.everyone]
    .filter((l) => !state.growthNotes[l.id])
    .slice(0, 2);
  const [browse, setBrowse] = useState<Stage>(stage);
  const browseFeed = useFeed(browse);
  const engineNext = feed.stories.find((s) => !read.has(s.id)) ?? feed.storyOfDay;
  const legacyNext = stories.find((s) => !read.has(s.id)) ?? at(stories, 0);
  const next: Story = engineNext ? fromEngine(engineNext) : legacyNext;
  const nextTrack = trackOf(next.track);
  const doneForYou = feed.stories.filter((s) => read.has(s.id)).length;
  const { data: lessons } = useLessons();
  const { data: progress } = useLessonProgress();
  const completed = new Set((progress ?? []).filter((p) => p.completedAt).map((p) => p.lessonId));
  const nextLesson = (lessons ?? []).find((l) => !completed.has(l.id));
  const questions = feed.questions.slice(0, 8);

  return (
    <ScrollView
      contentContainerStyle={{ padding: space.lg, gap: space.lg, paddingBottom: space.xxl }}
    >
      <StageCheckBanner />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Continue: ${next.title}. ${next.hook}`}
        onPress={() => router.push({ pathname: "/story/[id]", params: { id: next.id } })}
        style={({ pressed }) => ({
          borderRadius: 26,
          overflow: "hidden",
          backgroundColor: look.sky[0],
          opacity: pressed ? 0.9 : 1,
        })}
      >
        <View>
          <Scene
            width={cardW}
            height={170}
            left={engineNext ? look.scene[0] : colors.rose}
            right={engineNext ? look.scene[1] : colors.gold}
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
              {`For you · ${storyMinutes(next)} min`}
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
              {next.couple.join(" and ")} · {engineNext ? next.hook : nextTrack.name}
            </Text>
            {feed.stories.length > 0 && (
              <View
                style={{
                  height: 4,
                  borderRadius: 4,
                  backgroundColor: "rgba(255,255,255,0.15)",
                  marginTop: 8,
                }}
              >
                <View
                  style={{
                    width: `${(doneForYou / feed.stories.length) * 100}%`,
                    height: 4,
                    borderRadius: 4,
                    backgroundColor: look.accent,
                  }}
                />
              </View>
            )}
          </View>
          <View
            style={{
              width: 48,
              height: 48,
              borderRadius: 24,
              backgroundColor: look.accent,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Icon name="play" size={18} color={look.onAccent} fill />
          </View>
        </View>
      </Pressable>

      <SectionHead title="For you" color={look.accent} />
      <SituationCard />
      {feed.situational.guides.slice(0, 2).map((g) => (
        <GuideRow key={g.id} guide={g} look={look} />
      ))}
      {feed.situational.stories
        .filter((s) => s.id !== next.id)
        .slice(0, 2)
        .map((s) => (
          <StoryRow key={s.id} story={s} look={look} read={read.has(s.id)} />
        ))}

      <SectionHead
        title="Your growth path"
        action="All lessons"
        color={look.accent}
        onAction={() => router.push("/growth")}
      />
      <CoachTipCard compact />
      {growthRows.map((l) => (
        <LessonRow key={l.id} lesson={l} tried={state.growthTried.includes(l.id)} />
      ))}

      {questions.length > 0 && (
        <>
          <SectionHead
            title="Questions for you"
            action={`All ${feed.questions.length}`}
            color={look.accent}
            onAction={() => router.push({ pathname: "/library", params: { kind: "questions" } })}
          />
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 10 }}
          >
            {asks.map((l) => (
              <AskCard key={l.id} lessonId={l.id} />
            ))}
            {questions.map((q) => (
              <QuestionCard
                key={q.id}
                question={q}
                look={look}
                answered={!!state.reflections[q.id]}
              />
            ))}
          </ScrollView>
        </>
      )}

      {feed.guides.length > 0 && (
        <>
          <SectionHead
            title="What to do when…"
            action={`All ${feed.guides.length}`}
            color={look.accent}
            onAction={() => router.push({ pathname: "/library", params: { kind: "guides" } })}
          />
          {feed.guides
            .filter((g) => !g.situations)
            .slice(0, 4)
            .map((g) => (
              <GuideRow key={g.id} guide={g} look={look} />
            ))}
        </>
      )}

      <SectionHead
        title="Learn every stage"
        action="Library"
        color={look.accent}
        onAction={() =>
          router.push({ pathname: "/library", params: { kind: "stories", stage: browse } })
        }
      />
      <Text
        style={{ fontFamily: font.body, fontSize: 13, color: colors.textSecondary, marginTop: -8 }}
      >
        {stageInfo[browse].detail}. Stories picked for age {age}.
      </Text>
      <StageTabs value={browse} onChange={setBrowse} look={look} />
      {browseFeed.stories.slice(0, 4).map((s) => (
        <StoryRow key={s.id} story={s} look={look} read={read.has(s.id)} />
      ))}
      {browseFeed.stories.length === 0 && (
        <Text style={{ fontFamily: font.body, fontSize: 13, color: colors.textSecondary }}>
          Stories for this stage at your age are on the way.
        </Text>
      )}

      <RowCard
        kicker={`Your year · ${look.name}`}
        title={`Life at ${age}`}
        detail="What's typical now, what people ask, what to work on"
        icon="calendar"
        iconColor={look.accent2}
        onPress={() => router.push("/year")}
      />

      <View
        style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" }}
      >
        <Text style={{ fontFamily: font.headingBold, fontSize: 18, color: colors.text }}>
          Couple skills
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

function TalkEmpty({ ask }: { ask(text: string): void }) {
  const { me } = useLifeStage();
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
      <CoachTipCard compact />
      <Starters onPick={ask} />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, justifyContent: "center" }}>
        {orderTools(tools, me)
          .slice(0, 4)
          .map((t) => (
            <ToolChip key={t.label} {...t} />
          ))}
      </View>
    </View>
  );
}

const tools: { id: string; icon: IconName; label: string; href: Href; color: string }[] = [
  { id: "calm", icon: "wind", label: "Calm down", href: "/coach/calm", color: colors.jade },
  {
    id: "clarity",
    icon: "compass",
    label: "What can I control?",
    href: "/coach/clarity",
    color: colors.gold,
  },
  { id: "reply", icon: "chat", label: "Help me reply", href: "/coach/reply", color: colors.rose },
  { id: "vent", icon: "mic", label: "Talk it out", href: "/coach/vent", color: colors.sky },
  {
    id: "second",
    icon: "scale",
    label: "Second opinion",
    href: "/coach/second-opinion",
    color: colors.gold,
  },
  {
    id: "lenses",
    icon: "quote",
    label: "Wisdom lenses",
    href: "/coach/lenses",
    color: colors.jade,
  },
  { id: "import", icon: "photo", label: "Read a chat", href: "/coach/import", color: colors.sky },
  {
    id: "counsellors",
    icon: "shield",
    label: "Find a counsellor",
    href: "/coach/counsellors",
    color: colors.rose,
  },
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
  const { me } = useLifeStage();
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
        {orderTools(tools, me).map((t) => (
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

import { router } from "expo-router";
import { Pressable, ScrollView, Text, View } from "react-native";
import { stages, type Guide, type Question, type Stage } from "@surrender/shared/engine";
import { Icon } from "@/components/icons";
import { Kicker, RowCard, Scene } from "@/components/kit";
import { fromEngine, storyMinutes } from "@/learn/stories";
import type { Story as EngineStory } from "@surrender/shared/engine";
import { stageInfo, type Look } from "@/lib/look";
import { useLifeStage } from "@/lib/stage";
import { colors, font, space } from "@/lib/theme";

/** "24 · Dating · Bloom" with a way to change it. */
export function StageChip() {
  const { age, stage, look } = useLifeStage();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`You're ${age}, ${stageInfo[stage].label}. Change`}
      onPress={() => router.push("/stage")}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        alignSelf: "flex-start",
        backgroundColor: `${look.accent}22`,
        borderWidth: 1,
        borderColor: `${look.accent}66`,
        borderRadius: 999,
        paddingLeft: 10,
        paddingRight: 12,
        paddingVertical: 6,
        opacity: pressed ? 0.8 : 1,
      })}
    >
      <Icon name={stageInfo[stage].icon} size={14} color={look.accent} />
      <Text style={{ fontFamily: font.bodySemibold, fontSize: 13, color: colors.text }}>
        {`${age} · ${stageInfo[stage].short} · ${look.name}`}
      </Text>
      <Text style={{ fontFamily: font.bodySemibold, fontSize: 13, color: look.accent }}>
        Change
      </Text>
    </Pressable>
  );
}

/** Shown when the member hasn't picked a stage, and again every 30 days. */
export function StageCheckBanner() {
  const { stage, look, checkDue, chosen } = useLifeStage();
  if (!checkDue) return null;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push("/stage")}
      style={({ pressed }) => ({
        backgroundColor: colors.surface,
        borderRadius: 24,
        padding: space.lg,
        gap: 6,
        borderWidth: 1.5,
        borderColor: look.accent,
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <Kicker color={look.accent}>{chosen ? "Monthly check-in" : "Make it yours"}</Kicker>
      <Text style={{ fontFamily: font.headingBold, fontSize: 18, color: colors.text }}>
        {chosen
          ? `Still ${stageInfo[stage].short.toLowerCase()}? Tell us where you are now.`
          : "Where are you in love and life right now?"}
      </Text>
      <Text style={{ fontFamily: font.body, fontSize: 13, color: colors.textSecondary }}>
        Your stories, questions and guides change with your answer. Takes ten seconds.
      </Text>
    </Pressable>
  );
}

/** Stage tabs for browsing what Coach teaches at every stage. */
export function StageTabs(props: { value: Stage; onChange(s: Stage): void; look: Look }) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ gap: 8 }}
    >
      {stages.map((s) => {
        const on = s === props.value;
        return (
          <Pressable
            key={s}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            onPress={() => props.onChange(s)}
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 6,
              borderRadius: 999,
              paddingHorizontal: 14,
              paddingVertical: 8,
              backgroundColor: on ? props.look.accent : colors.surface,
            }}
          >
            <Icon
              name={stageInfo[s].icon}
              size={14}
              color={on ? props.look.onAccent : props.look.accent}
            />
            <Text
              style={{
                fontFamily: font.bodySemibold,
                fontSize: 13,
                color: on ? props.look.onAccent : colors.text,
              }}
            >
              {stageInfo[s].short}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

/** A question card for a horizontal row. */
export function QuestionCard(props: {
  question: Question;
  look: Look;
  answered: boolean;
  width?: number;
  wide?: boolean;
}) {
  const q = props.question;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={q.text}
      onPress={() => router.push({ pathname: "/reflect/[id]", params: { id: q.id } })}
      style={({ pressed }) => ({
        width: props.wide ? undefined : (props.width ?? 240),
        minHeight: props.wide ? 110 : 150,
        backgroundColor: colors.surface,
        borderRadius: 22,
        padding: space.lg,
        gap: space.sm,
        justifyContent: "space-between",
        borderTopWidth: 3,
        borderTopColor: props.answered ? colors.jade : props.look.accent,
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <Text style={{ fontFamily: font.serif, fontSize: 17, lineHeight: 23, color: colors.text }}>
        {q.text}
      </Text>
      <Text
        style={{
          fontFamily: font.bodySemibold,
          fontSize: 12,
          color: props.answered ? colors.jade : colors.textSecondary,
        }}
      >
        {props.answered
          ? "Answered"
          : {
              self: "Ask yourself",
              partner: "Ask your partner",
              date: "Ask on a date",
              family: "With family",
              friends: "With a friend",
            }[q.kind]}
      </Text>
    </Pressable>
  );
}

export function GuideRow({ guide, look }: { guide: Guide; look: Look }) {
  return (
    <RowCard
      kicker="What to do"
      kickerColor={look.accent}
      title={guide.ask}
      detail={guide.short}
      icon="compass"
      iconColor={look.accent}
      onPress={() => router.push({ pathname: "/guide/[id]", params: { id: guide.id } })}
    />
  );
}

export function StoryRow({ story, look, read }: { story: EngineStory; look: Look; read: boolean }) {
  const s = fromEngine(story);
  return (
    <RowCard
      kicker={`${storyMinutes(s)} min story${read ? " · read" : ""}`}
      kickerColor={read ? colors.jade : look.accent2}
      title={s.title}
      detail={`${s.couple.join(" and ")} · ${s.hook}`}
      left={
        <View style={{ width: 64, height: 64, borderRadius: 16, overflow: "hidden" }}>
          <Scene
            width={64}
            height={64}
            left={look.scene[0]}
            right={look.scene[1]}
            prop={s.frames[0]?.prop}
          />
        </View>
      }
      onPress={() => router.push({ pathname: "/story/[id]", params: { id: s.id } })}
    />
  );
}

export function SectionHead(props: {
  title: string;
  action?: string;
  onAction?(): void;
  color?: string;
}) {
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" }}>
      <Text style={{ fontFamily: font.headingBold, fontSize: 18, color: colors.text }}>
        {props.title}
      </Text>
      {props.action && (
        <Pressable accessibilityRole="button" onPress={props.onAction} hitSlop={8}>
          <Text
            style={{
              fontFamily: font.bodySemibold,
              fontSize: 13,
              color: props.color ?? colors.primary,
            }}
          >
            {props.action}
          </Text>
        </Pressable>
      )}
    </View>
  );
}

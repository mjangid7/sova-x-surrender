import { router } from "expo-router";
import { Pressable, Text, View } from "react-native";
import { Icon } from "@/components/icons";
import { Kicker, RowCard } from "@/components/kit";
import { growthLesson, type GrowthLesson } from "@/learn/growth";
import { coachTip, startersFor } from "@/learn/personal";
import { needStarters } from "@/learn/insight";
import { useInsight } from "@/learn/use-insight";
import { useLifeStage } from "@/lib/stage";
import { colors, font, space } from "@/lib/theme";
import { today } from "@/preview/content";
import { usePreview } from "@/preview/store";
import { checkupDue, results, toWork } from "@/learn/checkups";
import { situationHelp, situationTool } from "@/lib/situation";

/** Today's growth lesson as a coach tip: one line to act on, and the lesson behind it. */
export function CoachTipCard({ compact }: { compact?: boolean }) {
  const { me, look } = useLifeStage();
  const { state } = usePreview();
  const tip = coachTip(me, today(), state.growthTried);
  if (!tip) return null;
  const accent = look.accent;
  const trying = state.growthTried.includes(tip.lesson.id);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Coach tip: ${tip.text}. Lesson: ${tip.lesson.title}`}
      onPress={() => router.push({ pathname: "/growth/[id]", params: { id: tip.lesson.id } })}
      style={({ pressed }) => ({
        alignSelf: "stretch",
        backgroundColor: colors.surface,
        borderRadius: 24,
        padding: compact ? space.md : space.lg,
        gap: space.sm,
        borderLeftWidth: 3,
        borderLeftColor: accent,
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Icon name="sprout" size={16} color={accent} />
        <Kicker color={accent}>Coach tip</Kicker>
        {trying && (
          <Text style={{ fontFamily: font.bodySemibold, fontSize: 12, color: colors.jade }}>
            · trying
          </Text>
        )}
      </View>
      <Text
        style={{
          fontFamily: font.headingBold,
          fontSize: compact ? 16 : 18,
          lineHeight: compact ? 22 : 25,
          color: colors.text,
        }}
      >
        {tip.text}
      </Text>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Text
          numberOfLines={1}
          style={{ flex: 1, fontFamily: font.body, fontSize: 13, color: colors.textSecondary }}
        >
          {`From “${tip.lesson.title}”`}
        </Text>
        <Text style={{ fontFamily: font.bodySemibold, fontSize: 13, color: look.accent }}>
          Read
        </Text>
      </View>
    </Pressable>
  );
}

/** Tap-to-ask starters for Talk, written for the member's gender and stage. */
export function Starters({ onPick }: { onPick(text: string): void }) {
  const { me } = useLifeStage();
  const { reading } = useInsight();
  const list = [...new Set([...needStarters(reading), ...startersFor(me)])].slice(0, 4);
  return (
    <View style={{ gap: 8, alignSelf: "stretch" }}>
      <Kicker color={colors.textSecondary}>You could ask</Kicker>
      {list.map((s) => (
        <Pressable
          key={s}
          accessibilityRole="button"
          accessibilityLabel={`Ask: ${s}`}
          onPress={() => onPick(s)}
          style={({ pressed }) => ({
            borderWidth: 1,
            borderColor: colors.line,
            borderRadius: 16,
            paddingHorizontal: 14,
            paddingVertical: 10,
            opacity: pressed ? 0.8 : 1,
          })}
        >
          <Text style={{ fontFamily: font.body, fontSize: 14, lineHeight: 20, color: colors.text }}>
            {s}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

/** A growth lesson's question, as a card for the questions row. */
export function AskCard({ lessonId, width }: { lessonId: string; width?: number }) {
  const { state } = usePreview();
  const { look } = useLifeStage();
  const lesson = growthLesson(lessonId);
  if (!lesson) return null;
  const accent = look.accent;
  const answered = !!state.growthNotes[lesson.id];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={lesson.ask}
      onPress={() => router.push({ pathname: "/growth/[id]", params: { id: lesson.id } })}
      style={({ pressed }) => ({
        width: width ?? 240,
        minHeight: 150,
        backgroundColor: colors.surface,
        borderRadius: 22,
        padding: space.lg,
        gap: space.sm,
        justifyContent: "space-between",
        borderTopWidth: 3,
        borderTopColor: answered ? colors.jade : accent,
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <Text style={{ fontFamily: font.serif, fontSize: 17, lineHeight: 23, color: colors.text }}>
        {lesson.ask}
      </Text>
      <Text
        style={{
          fontFamily: font.bodySemibold,
          fontSize: 12,
          color: answered ? colors.jade : accent,
        }}
      >
        {answered ? "Answered" : "Ask yourself"}
      </Text>
    </Pressable>
  );
}

/** A growth lesson in a list. */
export function LessonRow({ lesson, tried }: { lesson: GrowthLesson; tried: boolean }) {
  const { look } = useLifeStage();
  const accent = look.accent;
  return (
    <RowCard
      kicker={tried ? "Trying" : "Lesson"}
      kickerColor={tried ? colors.jade : accent}
      title={lesson.title}
      detail={lesson.hook}
      icon={tried ? "check" : "sprout"}
      iconColor={tried ? colors.jade : accent}
      onPress={() => router.push({ pathname: "/growth/[id]", params: { id: lesson.id } })}
    />
  );
}

/**
 * The member's situation on one card: what the app is focusing on for them, their monthly
 * check-up (due, or what it found), and where to get help for the situations that need it.
 */
export function SituationCard() {
  const { situation, look } = useLifeStage();
  const { state } = usePreview();
  const saved = state.checkups[situation];
  const due = checkupDue(saved?.at, today());
  const work = saved ? toWork(results(situation, saved.answers)) : [];
  const help = situationHelp[situation]?.filter((h) => h.number) ?? [];
  const tool = situationTool[situation];
  return (
    <View
      style={{
        backgroundColor: colors.surface,
        borderRadius: 24,
        padding: space.lg,
        gap: space.sm,
        borderWidth: 1.5,
        borderColor: `${look.accent}55`,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Icon name="check" size={16} color={look.accent} />
        <Kicker color={look.accent}>Monthly check-up</Kicker>
      </View>
      <Pressable
        accessibilityRole="button"
        onPress={() => router.push("/checkup")}
        style={({ pressed }) => ({
          flexDirection: "row",
          alignItems: "center",
          gap: space.md,
          backgroundColor: due ? look.accent : colors.surfaceRaised,
          borderRadius: 16,
          padding: space.md,
          opacity: pressed ? 0.85 : 1,
        })}
      >
        <Icon name="check" size={18} color={due ? look.onAccent : look.accent} stroke={2.6} />
        <View style={{ flex: 1 }}>
          <Text
            style={{
              fontFamily: font.bodySemibold,
              fontSize: 15,
              color: due ? look.onAccent : colors.text,
            }}
          >
            {due
              ? saved
                ? "Your check-up is due"
                : "Take your check-up · 2 min"
              : work.length
                ? `${work.length} area${work.length === 1 ? "" : "s"} to look after`
                : "Check-up: all steady"}
          </Text>
          {!due && work[0] && (
            <Text style={{ fontFamily: font.body, fontSize: 13, color: colors.textSecondary }}>
              {`Start with ${work[0].question.area.toLowerCase()}`}
            </Text>
          )}
        </View>
        <Icon name="chevron" size={16} color={due ? look.onAccent : colors.textSecondary} />
      </Pressable>
      {tool && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${tool.label}. ${tool.detail}`}
          onPress={() => router.push(tool.href)}
          style={({ pressed }) => ({
            flexDirection: "row",
            alignItems: "center",
            gap: space.md,
            backgroundColor: colors.surfaceRaised,
            borderRadius: 16,
            padding: space.md,
            opacity: pressed ? 0.85 : 1,
          })}
        >
          <Icon name={tool.icon} size={18} color={look.accent} />
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: font.bodySemibold, fontSize: 15, color: colors.text }}>
              {tool.label}
            </Text>
            <Text style={{ fontFamily: font.body, fontSize: 13, color: colors.textSecondary }}>
              {tool.detail}
            </Text>
          </View>
          <Icon name="chevron" size={16} color={colors.textSecondary} />
        </Pressable>
      )}
      {help.length > 0 && (
        <Text
          style={{
            fontFamily: font.body,
            fontSize: 12,
            lineHeight: 17,
            color: colors.textSecondary,
          }}
        >
          {`Help any time: ${help.map((h) => `${h.label} ${h.number}`).join(" · ")}`}
        </Text>
      )}
    </View>
  );
}

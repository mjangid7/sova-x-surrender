import { router } from "expo-router";
import { Pressable, Text, View } from "react-native";
import { format, lessonMinutes } from "@surrender/shared";
import { Icon } from "@/components/icons";
import { Heading, Screen, Small, styles } from "@/components/ui";
import { useI18n } from "@/lib/i18n";
import { useLessonProgress, useLessons } from "@/lib/queries";
import { colors, font } from "@/lib/theme";
import { config } from "@/lib/config";
import { GrowSections } from "@/preview/grow-sections";
import { RowCard } from "@/components/kit";
import { lessonsFor } from "@/learn/personal";
import { useLifeStage } from "@/lib/stage";
import { usePreview } from "@/preview/store";

/**
 * Grow: the member's own growth. The ten principles are each a short module; text is data,
 * so it changes without a release. The preview adds paths, feelings, goals and more.
 */
export default function Grow() {
  const { m } = useI18n();
  const t = m.me.learn;
  const { data: lessons } = useLessons();
  const { data: progress } = useLessonProgress();
  const completed = new Set((progress ?? []).filter((p) => p.completedAt).map((p) => p.lessonId));
  const done = (lessons ?? []).filter((l) => completed.has(l.id)).length;
  const { me, look } = useLifeStage();
  const { state } = usePreview();
  const growth = lessonsFor(me);
  const yours = [...growth.mine, ...growth.everyone];
  const tried = yours.filter((l) => state.growthTried.includes(l.id)).length;

  return (
    <Screen>
      {config.previewEnabled && <GrowSections />}
      <RowCard
        kicker={`${tried} of ${yours.length} tried`}
        kickerColor={look.accent}
        title="Your growth path"
        detail="Short lessons picked for you, each with one thing to try today"
        icon="sprout"
        iconColor={look.accent}
        onPress={() => router.push("/growth")}
      />
      <Heading>{m.app.learnTitle}</Heading>
      <Small>{format(t.progress, { done })}</Small>
      {(lessons ?? []).map((lesson) => {
        const isDone = completed.has(lesson.id);
        return (
          <Pressable
            key={lesson.id}
            accessibilityRole="button"
            accessibilityLabel={`${lesson.position}. ${lesson.title}${isDone ? `, ${t.done}` : ""}`}
            onPress={() => router.push({ pathname: "/lesson/[id]", params: { id: lesson.id } })}
            style={[styles.card, { flexDirection: "row", alignItems: "center", gap: 16 }]}
          >
            <View
              style={{
                width: 36,
                height: 36,
                borderRadius: 18,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: isDone ? colors.alignedBackground : colors.surfaceRaised,
              }}
            >
              {isDone ? (
                <Icon name="check" size={18} color={colors.aligned} />
              ) : (
                <Text style={{ fontFamily: font.heading, fontSize: 16, color: colors.primary }}>
                  {lesson.position}
                </Text>
              )}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: font.bodySemibold, fontSize: 16, color: colors.text }}>
                {lesson.title}
              </Text>
              <Small>
                {isDone ? t.done : format(t.minutes, { minutes: lessonMinutes(lesson.body) })}
              </Small>
            </View>
          </Pressable>
        );
      })}
    </Screen>
  );
}

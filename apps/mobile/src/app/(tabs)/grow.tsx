import { router } from "expo-router";
import { Pressable, Text, View } from "react-native";
import { format, lessonMinutes } from "@surrender/shared";
import { Body, Screen, Small, Title, styles } from "@/components/ui";
import { useI18n } from "@/lib/i18n";
import { useLessonProgress, useLessons } from "@/lib/queries";
import { colors, font } from "@/lib/theme";
import { config } from "@/lib/config";
import { GrowSections } from "@/preview/grow-sections";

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

  return (
    <Screen>
      {config.previewEnabled && <GrowSections />}
      <Title>{m.app.learnTitle}</Title>
      <Body muted>{t.intro}</Body>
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
            <Text
              style={{
                fontFamily: font.heading,
                fontSize: 22,
                color: isDone ? colors.textSecondary : colors.primary,
                width: 32,
              }}
            >
              {isDone ? "✓" : lesson.position}
            </Text>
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

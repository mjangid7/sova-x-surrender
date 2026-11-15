import { useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { Pressable, Text, View } from "react-native";
import { format, lessonMinutes } from "@surrender/shared";
import { Body, Button, Card, Heading, Screen, Small, Title, styles } from "@/components/ui";
import { useApi } from "@/lib/api";
import { partOfDay } from "@/lib/dates";
import { useI18n } from "@/lib/i18n";
import {
  keys,
  useCheckins,
  useExpectations,
  useLessonProgress,
  useLessons,
  useProfile,
  useSafetyNotes,
} from "@/lib/queries";
import { colors, font } from "@/lib/theme";
import { config } from "@/lib/config";
import { TodayBottom, TodayMiddle, TodayTop } from "@/preview/today-cards";

export default function Today() {
  const { m } = useI18n();
  const t = m.me.today;
  const api = useApi();
  const queryClient = useQueryClient();
  const { data: profile } = useProfile();
  const { data: checkins } = useCheckins();
  const { data: expectations } = useExpectations();
  const { data: lessons } = useLessons();
  const { data: progress } = useLessonProgress();
  const { data: notes } = useSafetyNotes();

  const completed = new Set((progress ?? []).filter((p) => p.completedAt).map((p) => p.lessonId));
  const nextLesson = (lessons ?? []).find((l) => !completed.has(l.id));
  const firstName = profile?.display_name.split(/\s+/)[0] ?? "";
  const answeredAreas = expectations?.length ?? 0;

  return (
    <Screen>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
        <Small>{m.app.todayTitle}</Small>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={m.app.settings}
          onPress={() => router.push("/settings")}
        >
          <Text style={{ fontFamily: font.bodySemibold, color: colors.primary, fontSize: 15 }}>
            {m.app.settings}
          </Text>
        </Pressable>
      </View>
      <Title>
        {t[partOfDay()]}
        {firstName ? `, ${firstName}` : ""}
      </Title>
      {!!checkins?.streak && <Small>{format(t.streak, { days: checkins.streak })}</Small>}

      {(notes ?? []).map((note) => (
        <Card key={note.id}>
          <Heading>{t.safetyTitle}</Heading>
          <Body>{note.category === "self_harm" ? t.safetySelfHarm : t.safetyUnsafe}</Body>
          <Button
            label={t.dismiss}
            variant="quiet"
            onPress={() =>
              void api
                ?.dismissSafetyNote(note.id)
                .then(() => queryClient.invalidateQueries({ queryKey: keys.safetyNotes }))
            }
          />
        </Card>
      ))}

      {config.previewEnabled && <TodayTop />}

      <Card>
        <Heading>{t.checkinTitle}</Heading>
        <Small>{t.checkinMinutes}</Small>
        {checkins?.doneToday ? (
          <>
            <Body muted>{checkins.checkins[0]?.reply ?? t.checkedIn}</Body>
            <Button label={t.checkedIn} variant="quiet" onPress={() => router.push("/checkin")} />
          </>
        ) : (
          <>
            <Body>{t.checkinPrompt}</Body>
            <Button label={t.startCheckin} onPress={() => router.push("/checkin")} />
          </>
        )}
      </Card>

      {config.previewEnabled && <TodayMiddle />}

      {answeredAreas < 7 && (
        <Card>
          <Heading>{t.expectationsTitle}</Heading>
          <Small>{format(m.me.expectations.progress, { done: answeredAreas })}</Small>
          <Button
            label={t.expectationsContinue}
            variant="quiet"
            onPress={() => router.push("/expectations")}
          />
        </Card>
      )}

      <Card>
        <Heading>{t.coachTitle}</Heading>
        <Small>{m.me.onlyYou}</Small>
        <Body>{t.coachPrompt}</Body>
        <Button label={t.openCoach} variant="quiet" onPress={() => router.push("/coach")} />
      </Card>

      <Card>
        {nextLesson ? (
          <>
            <Small>
              {t.nextPrinciple} ·{" "}
              {format(m.me.learn.minutes, { minutes: lessonMinutes(nextLesson.body) })}
            </Small>
            <Heading>
              {nextLesson.position}. {nextLesson.title}
            </Heading>
            <Button
              label={m.app.learnTitle}
              variant="quiet"
              onPress={() =>
                router.push({ pathname: "/lesson/[id]", params: { id: nextLesson.id } })
              }
            />
          </>
        ) : (
          lessons && <Body>{t.allPrinciples}</Body>
        )}
      </Card>
      {config.previewEnabled && <TodayBottom />}
      <View style={styles.content} />
    </Screen>
  );
}

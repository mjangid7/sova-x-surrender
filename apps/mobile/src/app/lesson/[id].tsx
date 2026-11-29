import { PageHero } from "@/components/page";
import { useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { View } from "react-native";
import { format, lessonSections } from "@surrender/shared";
import {
  Body,
  Button,
  Card,
  ErrorText,
  Field,
  Heading,
  PrivateBadge,
  Screen,
  Small,
} from "@/components/ui";
import { useApi } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { keys, useLessonProgress, useLessons } from "@/lib/queries";
import { ShareWithPartner } from "@/preview/chat-ui";
import { Kicker } from "@/components/kit";
import { principleNotes } from "@/learn/growth";
import { colors } from "@/lib/theme";
import { useLifeStage } from "@/lib/stage";

/** One module, a section at a time. The last section is the exercise the member answers. */
export default function LessonScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { m } = useI18n();
  const t = m.me.learn;
  const api = useApi();
  const queryClient = useQueryClient();
  const { data: lessons } = useLessons();
  const { data: progress } = useLessonProgress();
  const lesson = lessons?.find((l) => l.id === id);
  const saved = progress?.find((p) => p.lessonId === id);
  const [step, setStep] = useState(0);
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { gender } = useLifeStage();

  useEffect(() => {
    if (saved?.answer) setAnswer(saved.answer);
  }, [saved?.answer]);

  if (!lesson) return <Screen>{null}</Screen>;
  const sections = lessonSections(lesson.body);
  const total = sections.length;
  const section = sections[step];
  const last = step === total - 1;

  async function finish() {
    if (!api || !lesson) return;
    setBusy(true);
    setError(null);
    try {
      await api.saveLessonProgress(lesson.id, { answer: answer.trim() || null, completed: true });
      await queryClient.invalidateQueries({ queryKey: keys.progress });
      router.back();
    } catch {
      setError(m.me.tryAgain);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <Small>
        {format(t.module, { number: lesson.position })} ·{" "}
        {format(m.me.step, { current: step + 1, total })}
      </Small>
      <PageHero title={lesson.title} />
      {section && (
        <Card>
          {section.heading && <Heading>{last ? t.yourTurn : section.heading}</Heading>}
          <Body>{section.text}</Body>
        </Card>
      )}
      {step === 0 && gender && principleNotes[lesson.position] && (
        <View
          style={{
            borderLeftWidth: 3,
            borderLeftColor: colors.sky,
            paddingLeft: 14,
            gap: 4,
          }}
        >
          <Kicker color={colors.sky}>A note for you</Kicker>
          <Body>{principleNotes[lesson.position]?.[gender]}</Body>
        </View>
      )}
      {last && (
        <>
          <PrivateBadge label={t.yourTurnPrivacy} />
          <Field
            label={t.answerLabel}
            value={answer}
            onChangeText={setAnswer}
            multiline
            maxLength={4000}
            style={{ minHeight: 120, textAlignVertical: "top", paddingTop: 12 }}
          />
        </>
      )}
      {error && <ErrorText>{error}</ErrorText>}
      <View style={{ flex: 1 }} />
      {last ? (
        <>
          <Button label={t.finish} onPress={() => void finish()} busy={busy} />
          <ShareWithPartner
            share="lesson"
            id={lesson.id}
            title={lesson.title}
            quote={sections[0]?.text ?? ""}
          />
        </>
      ) : (
        <Button label={m.me.next} onPress={() => setStep(step + 1)} />
      )}
      {step > 0 && <Button label={m.me.back} variant="quiet" onPress={() => setStep(step - 1)} />}
    </Screen>
  );
}

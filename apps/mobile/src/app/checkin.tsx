import { useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { format } from "@surrender/shared";
import {
  Body,
  Button,
  Card,
  Choice,
  ErrorText,
  Field,
  Heading,
  PrivateBadge,
  Screen,
  Small,
  Title,
} from "@/components/ui";
import { useApi } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { keys, useCheckins } from "@/lib/queries";

const MOODS = ["1", "2", "3", "4", "5"] as const;

/** The two-minute daily check-in: how you are, what is on your mind, and a short reply. */
export default function Checkin() {
  const { m } = useI18n();
  const t = m.me.checkin;
  const api = useApi();
  const queryClient = useQueryClient();
  const { data } = useCheckins();
  const [mood, setMood] = useState<number | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ reply: string; streak: number } | null>(null);

  async function submit() {
    if (!api || !mood) return;
    setBusy(true);
    setError(null);
    const r = await api.checkIn(mood, note.trim() || null);
    setBusy(false);
    if (r.ok) {
      setResult({ reply: r.reply, streak: r.streak });
      void queryClient.invalidateQueries({ queryKey: keys.checkins });
    } else if (r.error === "already_checked_in") {
      void queryClient.invalidateQueries({ queryKey: keys.checkins });
      setError(t.already);
    } else setError(m.me.tryAgain);
  }

  const todays = data?.doneToday ? data.checkins[0] : null;
  const reply = result?.reply ?? todays?.reply ?? null;
  const streak = result?.streak ?? data?.streak ?? 0;

  return (
    <Screen>
      <Title>{t.title}</Title>
      <PrivateBadge label={m.me.onlyYou} />
      {streak > 0 && <Small>{format(m.me.today.streak, { days: streak })}</Small>}
      {reply ? (
        <>
          {todays?.note && !result && <Body muted>{todays.note}</Body>}
          <Card>
            <Heading>{t.yourCoach}</Heading>
            <Body>{reply}</Body>
          </Card>
          <View style={{ flex: 1 }} />
          <Button label={t.talkMore} variant="quiet" onPress={() => router.replace("/coach")} />
          <Button label={t.finish} onPress={() => router.back()} />
        </>
      ) : (
        <>
          <Heading>{t.moodQuestion}</Heading>
          <View accessibilityRole="radiogroup" style={{ gap: 8 }}>
            {MOODS.map((value) => (
              <Choice
                key={value}
                label={t.moods[value]}
                selected={mood === Number(value)}
                onPress={() => setMood(Number(value))}
              />
            ))}
          </View>
          <Field
            label={t.noteQuestion}
            placeholder={t.notePlaceholder}
            value={note}
            onChangeText={setNote}
            multiline
            maxLength={500}
            style={{ minHeight: 96, textAlignVertical: "top", paddingTop: 12 }}
          />
          {error && <ErrorText>{error}</ErrorText>}
          <Button label={t.submit} onPress={() => void submit()} busy={busy} disabled={!mood} />
        </>
      )}
    </Screen>
  );
}

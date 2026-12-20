import { useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Text, View } from "react-native";
import { format } from "@surrender/shared";
import { useCelebrate } from "@/components/celebrate";
import { MoodDots, Orb } from "@/components/kit";
import { PageHero } from "@/components/page";
import { Button, Card, ErrorText, Field, Screen, Small } from "@/components/ui";
import { useApi } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { useLook } from "@/lib/look-context";
import { keys, useCheckins } from "@/lib/queries";
import { colors, font, space } from "@/lib/theme";
import { ShareWithPartner } from "@/preview/chat-ui";
import { PickedForYou } from "@/components/insight-card";
import { Chip, Chips } from "@/preview/ui";

const behind = ["Work", "Family", "Partner", "Friends", "Money", "Health", "Sleep", "Nothing big"];

/** The two-minute daily check-in: how you are, what is behind it, and a short reply. */
export default function Checkin() {
  const { m } = useI18n();
  const t = m.me.checkin;
  const api = useApi();
  const look = useLook();
  const queryClient = useQueryClient();
  const { celebrate } = useCelebrate();
  const { data } = useCheckins();
  const params = useLocalSearchParams<{ mood?: string }>();
  const preset = Number(params.mood);
  const [mood, setMood] = useState<number | null>(preset >= 1 && preset <= 5 ? preset : null);
  const [tags, setTags] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ reply: string; streak: number } | null>(null);

  async function submit() {
    if (!api || !mood) return;
    setBusy(true);
    setError(null);
    // The server takes up to 500 characters, chosen tags included.
    const text = [tags.join(", "), note.trim()].filter(Boolean).join(". ").slice(0, 500);
    const r = await api.checkIn(mood, text || null);
    setBusy(false);
    if (r.ok) {
      setResult({ reply: r.reply, streak: r.streak });
      void queryClient.invalidateQueries({ queryKey: keys.checkins });
      celebrate({
        title: "Checked in",
        line:
          r.streak > 1
            ? `${format(m.me.today.streak, { days: r.streak })}. A missed day never breaks it.`
            : "Two minutes for yourself. That's how it starts.",
        icon: "sun",
        daily: "checkin",
      });
    } else if (r.error === "already_checked_in") {
      void queryClient.invalidateQueries({ queryKey: keys.checkins });
      setError(t.already);
    } else if (r.error === "under_review") setError(t.paused);
    else setError(m.me.tryAgain);
  }

  const todays = data?.doneToday ? data.checkins[0] : null;
  const reply = result?.reply ?? todays?.reply ?? null;
  const streak = result?.streak ?? data?.streak ?? 0;

  if (reply)
    return (
      <Screen>
        <PageHero
          kicker={streak > 0 ? format(m.me.today.streak, { days: streak }) : t.title}
          title="You checked in today"
          who="private"
        />
        {todays?.note && !result && <Small>{`You said: ${todays.note}`}</Small>}
        <View style={{ flexDirection: "row", gap: space.md, alignItems: "flex-start" }}>
          <Orb size={44} color={look.accent} />
          <View
            style={{
              flex: 1,
              backgroundColor: colors.surface,
              borderRadius: 24,
              borderTopLeftRadius: 8,
              padding: space.lg,
              gap: 6,
            }}
          >
            <Text style={{ fontFamily: font.bodySemibold, fontSize: 13, color: look.accent }}>
              {t.yourCoach}
            </Text>
            <Text
              style={{ fontFamily: font.serif, fontSize: 19, lineHeight: 27, color: colors.text }}
            >
              {reply}
            </Text>
          </View>
        </View>
        <PickedForYou compact />
        <View style={{ flex: 1 }} />
        <Button label={t.finish} onPress={() => router.back()} />
        <ShareWithPartner
          label="Let my partner know how I am"
          share="checkin"
          title={t.moods[String(todays?.mood ?? mood ?? 3) as "3"]}
          quote={note.trim() || todays?.note || ""}
        />
        <Button
          label={t.talkMore}
          variant="quiet"
          icon="chat"
          onPress={() => router.replace("/coach?mode=talk")}
        />
      </Screen>
    );

  return (
    <Screen>
      <PageHero kicker="2 minutes" title={t.moodQuestion} who="private" />
      <Card>
        <MoodDots value={mood} onChange={setMood} labels={t.moods} />
      </Card>
      {mood !== null && (
        <>
          <View style={{ gap: space.sm }}>
            <Text style={{ fontFamily: font.headingBold, fontSize: 18, color: colors.text }}>
              What's behind it?
            </Text>
            <Chips>
              {behind.map((b) => (
                <Chip
                  key={b}
                  label={b}
                  selected={tags.includes(b)}
                  onPress={() =>
                    setTags(tags.includes(b) ? tags.filter((x) => x !== b) : [...tags, b])
                  }
                />
              ))}
            </Chips>
          </View>
          <Field
            label={`${t.noteQuestion} (${t.notePlaceholder.toLowerCase()})`}
            placeholder="Say it or type it"
            value={note}
            onChangeText={setNote}
            multiline
            maxLength={460}
          />
        </>
      )}
      {error && <ErrorText>{error}</ErrorText>}
      <View style={{ flex: 1 }} />
      <Button label={t.submit} onPress={() => void submit()} busy={busy} disabled={!mood} />
    </Screen>
  );
}

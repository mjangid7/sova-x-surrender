import { router, useLocalSearchParams } from "expo-router";
import { useRef, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  IconButton,
  Initial,
  Kicker,
  MicButton,
  Pill,
  VoiceField,
  VoiceLanguages,
  Waveform,
  languageOf,
} from "@/components/kit";
import { Button } from "@/components/ui";
import { practiceFeedback, storyById, trackOf, type PracticeFeedback } from "@/learn/stories";
import { colors, font, space } from "@/lib/theme";
import { appendSpoken, useVoice } from "@/lib/voice";
import { today } from "@/preview/content";
import { usePreview } from "@/preview/store";

/**
 * Practise the better response out loud. The coach plays the other person; you answer by
 * voice (or typing) and get quick feedback on what landed and what to drop.
 */
export default function Practice() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const story = storyById(id ?? "");
  const { update } = usePreview();
  const [said, setSaid] = useState("");
  const [attempt, setAttempt] = useState(1);
  const [feedback, setFeedback] = useState<PracticeFeedback | null>(null);
  const [typing, setTyping] = useState(false);
  const [lang, setLang] = useState("en");
  const latest = useRef("");
  latest.current = said;
  const voice = useVoice((text) => setSaid((s) => appendSpoken(s, text)));

  if (!story) return null;
  const track = trackOf(story.track);
  const p = story.practice;

  function check(text: string) {
    if (!text.trim() || !story) return;
    setFeedback(practiceFeedback(text));
    update((s) => ({
      ...s,
      practiced: s.practiced.includes(story.id) ? s.practiced : [...s.practiced, story.id],
      practiceDays: s.practiceDays.includes(today())
        ? s.practiceDays
        : [...s.practiceDays, today()],
    }));
  }

  function toggleMic() {
    if (voice.listening) {
      voice.stop();
      // The last phrase arrives just after stopping.
      setTimeout(() => check(latest.current), 600);
    } else {
      setSaid("");
      setFeedback(null);
      voice.start(languageOf(lang));
    }
  }

  function again() {
    setSaid("");
    setFeedback(null);
    setAttempt((a) => Math.min(a + 1, 3));
  }

  const live = voice.listening ? appendSpoken(said, voice.interim) : said;

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: colors.ground }}
      edges={["top", "left", "right", "bottom"]}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          paddingHorizontal: space.sm,
        }}
      >
        <IconButton
          icon="close"
          label="Close practice"
          onPress={() => (router.canGoBack() ? router.back() : router.replace("/coach"))}
        />
        <Kicker color={track.color}>Practice · {p.skill}</Kicker>
        <Text
          style={{
            fontFamily: font.body,
            fontSize: 13,
            color: colors.textSecondary,
            width: 70,
            textAlign: "right",
            paddingRight: space.sm,
          }}
        >
          Try {attempt} of 3
        </Text>
      </View>
      <ScrollView
        contentContainerStyle={{ padding: space.lg, gap: space.lg, alignItems: "stretch" }}
      >
        <View style={{ alignItems: "center", gap: space.sm }}>
          <View style={{ padding: 10, borderRadius: 70, backgroundColor: `${colors.rose}22` }}>
            <Initial name={p.as} color={colors.rose} size={84} />
          </View>
          <Text style={{ fontFamily: font.body, fontSize: 13, color: colors.textSecondary }}>
            {p.as}, played by your coach
          </Text>
          <View
            style={{
              backgroundColor: "#3E2A33",
              borderRadius: 20,
              borderBottomLeftRadius: 6,
              paddingHorizontal: space.lg,
              paddingVertical: space.md,
              maxWidth: 420,
            }}
          >
            <Text
              style={{
                fontFamily: font.serif,
                fontSize: 20,
                lineHeight: 27,
                color: "#F6D9D3",
                textAlign: "center",
              }}
            >
              “{p.line}”
            </Text>
          </View>
        </View>

        {!!live && (
          <View style={{ alignItems: "flex-end", gap: 4 }}>
            <Text
              style={{ fontFamily: font.bodySemibold, fontSize: 12, color: colors.textSecondary }}
            >
              {voice.listening ? "Listening…" : "You said"}
            </Text>
            <View
              style={{
                maxWidth: "88%",
                backgroundColor: "#3A3218",
                borderRadius: 20,
                borderBottomRightRadius: 6,
                padding: space.md,
              }}
            >
              <Text
                style={{ fontFamily: font.body, fontSize: 16, lineHeight: 22, color: "#F4E7BC" }}
              >
                {live}
              </Text>
            </View>
          </View>
        )}

        {feedback && (
          <View
            style={{
              backgroundColor: colors.surface,
              borderRadius: 22,
              padding: space.lg,
              gap: space.sm,
            }}
          >
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
              {feedback.good.map((g) => (
                <Pill key={g} label={g} color={colors.jade} />
              ))}
              {feedback.watch.map((w) => (
                <Pill key={w} label={w} color={colors.toDiscuss} />
              ))}
            </View>
            <Text style={{ fontFamily: font.body, fontSize: 15, lineHeight: 22, color: "#DDE2EA" }}>
              {feedback.note}
            </Text>
            <Text
              style={{
                fontFamily: font.body,
                fontSize: 14,
                lineHeight: 20,
                color: colors.textSecondary,
              }}
            >
              Tip: {p.tip}
            </Text>
          </View>
        )}

        {!feedback && !voice.listening && !said && (
          <Text
            style={{
              fontFamily: font.body,
              fontSize: 14,
              lineHeight: 20,
              color: colors.textSecondary,
              textAlign: "center",
            }}
          >
            {p.tip}
          </Text>
        )}

        {typing && !feedback && (
          <View style={{ gap: space.sm }}>
            <VoiceField
              label="Your reply"
              hideLabel
              value={said}
              onChangeText={setSaid}
              multiline
              placeholder="What would you say?"
            />
            <Button label="Check my reply" onPress={() => check(said)} disabled={!said.trim()} />
          </View>
        )}
      </ScrollView>

      <View style={{ alignItems: "center", gap: space.xs, paddingBottom: space.lg }}>
        {feedback ? (
          <View style={{ width: "100%", paddingHorizontal: space.lg, gap: space.sm }}>
            <Button label={attempt < 3 ? "Try again" : "Once more"} onPress={again} />
            <Button
              label="Done"
              variant="quiet"
              onPress={() => (router.canGoBack() ? router.back() : router.replace("/coach"))}
            />
          </View>
        ) : (
          !typing && (
            <>
              {voice.listening ? (
                <VoiceLanguages value={lang} onChange={(k) => setLang(k)} />
              ) : null}
              <Waveform active={voice.listening} />
              <MicButton listening={voice.listening} onPress={toggleMic} size={76} />
              <Text style={{ fontFamily: font.bodySemibold, fontSize: 14, color: "#C9CFDA" }}>
                {voice.listening ? "Tap when you're done" : "Tap and say it out loud"}
              </Text>
              {voice.error && (
                <Text
                  style={{
                    fontFamily: font.body,
                    fontSize: 13,
                    color: colors.textSecondary,
                    textAlign: "center",
                    paddingHorizontal: space.xl,
                  }}
                >
                  {voice.error === "keyboard"
                    ? "Voice works in Chrome, Edge and Safari."
                    : "Couldn't use the microphone."}{" "}
                  You can type instead.
                </Text>
              )}
              <Button label="Type instead" variant="quiet" onPress={() => setTyping(true)} />
            </>
          )
        )}
      </View>
    </SafeAreaView>
  );
}

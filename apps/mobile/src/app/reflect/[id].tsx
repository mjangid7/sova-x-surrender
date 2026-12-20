import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { engineQuestion, type Question } from "@surrender/shared/engine";
import { useCelebrate } from "@/components/celebrate";
import { Icon } from "@/components/icons";
import { Pill, Serif, VoiceAnswer } from "@/components/kit";
import { Sources } from "@/components/sources";
import { Button, PrivateBadge, Screen } from "@/components/ui";
import { feedFor } from "@/learn/feed";
import { useLook } from "@/lib/look-context";
import { shareText } from "@/lib/share";
import { useLifeStage } from "@/lib/stage";
import { colors, font, space } from "@/lib/theme";
import { today } from "@/lib/dates";
import { useMember } from "@/member/store";
import { Chip, Chips } from "@/components/tool-screen";

const kindLabel: Record<Question["kind"], string> = {
  self: "A question for you",
  partner: "Ask your partner",
  date: "Ask on a date",
  family: "Talk it over with family",
  friends: "Ask a friend",
};

const starters = ["Honestly,", "What I want is", "What scares me is", "I've never said this, but"];

/** One question to sit with: answer it privately by voice or text, or take it to someone. */
export default function Reflect() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const question = engineQuestion(id ?? "");
  const { age, stage, gender, situation, kids } = useLifeStage();
  const look = useLook();
  const { state, update } = useMember();
  const { celebrate, toast } = useCelebrate();
  const [text, setText] = useState(question ? (state.reflections[question.id]?.text ?? "") : "");
  const [why, setWhy] = useState(false);
  if (!question)
    return (
      <Screen>
        <Serif>That question isn't here any more.</Serif>
      </Screen>
    );
  const others = feedFor({ age, stage, day: today(), gender, situation, kids }).questions.filter(
    (q) => q.id !== question.id,
  );
  const next = others.find((q) => !state.reflections[q.id]) ?? others[0];
  const answered = !!state.reflections[question.id];
  const forOthers = question.kind !== "self";

  function keep() {
    if (!question) return;
    update((s) => ({
      ...s,
      reflections: { ...s.reflections, [question.id]: { text: text.trim(), at: today() } },
    }));
    celebrate({
      title: answered ? "Answer updated" : "Kept, just for you",
      line: "Putting it into words is the hard part. You can come back to it any time.",
      icon: "chat",
      daily: "question",
      ...(next
        ? {
            next: {
              label: "One more question",
              onPress: () => router.replace({ pathname: "/reflect/[id]", params: { id: next.id } }),
            },
          }
        : {}),
    });
  }

  return (
    <Screen>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <View style={{ flexDirection: "row", gap: 8 }}>
          <Pill label={kindLabel[question.kind]} color={look.accent} filled />
          <Pill label={["", "Light", "Real", "Deep"][question.depth] ?? ""} color={look.accent2} />
        </View>
        <PrivateBadge label="Only you" />
      </View>
      <View style={{ gap: space.sm }}>
        <Serif size={28}>{question.text}</Serif>
        {question.hinglish && (
          <Text
            style={{
              fontFamily: font.body,
              fontSize: 15,
              lineHeight: 22,
              color: colors.textSecondary,
            }}
          >
            {question.hinglish}
          </Text>
        )}
      </View>

      <View
        style={{
          backgroundColor: colors.surface,
          borderRadius: 28,
          padding: space.lg,
          gap: space.md,
          borderWidth: 1,
          borderColor: `${look.accent}33`,
        }}
      >
        <VoiceAnswer
          value={text}
          onChange={setText}
          placeholder="Tap the mic and talk, or type here."
        />
        {!text.trim() && (
          <View style={{ gap: 8 }}>
            <Text
              style={{ fontFamily: font.bodySemibold, fontSize: 13, color: colors.textSecondary }}
            >
              Stuck? Start with
            </Text>
            <Chips>
              {starters.map((s) => (
                <Chip key={s} label={s} onPress={() => setText(`${s} `)} />
              ))}
            </Chips>
          </View>
        )}
      </View>

      <Button
        label={answered ? "Update my answer" : "Keep my answer"}
        disabled={!text.trim()}
        onPress={keep}
      />
      {forOthers && (
        <Button
          label="Send this question to them"
          variant="quiet"
          icon="letter"
          onPress={() =>
            void shareText(`${question.text}\n\n(A question from Surrender)`).then((r) => {
              if (r === "copied") toast("Copied. Paste it in your chat.");
            })
          }
        />
      )}

      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: why }}
        onPress={() => setWhy(!why)}
        style={{
          backgroundColor: "rgba(255,255,255,0.04)",
          borderRadius: 22,
          padding: space.lg,
          gap: 8,
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Icon name="sparkle" size={16} color={colors.jade} />
          <Text
            style={{ flex: 1, fontFamily: font.bodySemibold, fontSize: 15, color: colors.text }}
          >
            Why this question matters
          </Text>
          <Text style={{ fontFamily: font.bodySemibold, fontSize: 13, color: colors.jade }}>
            {why ? "Hide" : "Show"}
          </Text>
        </View>
        {why && (
          <>
            <Text style={{ fontFamily: font.body, fontSize: 15, lineHeight: 22, color: "#C9CFDA" }}>
              {question.why}
            </Text>
            <Sources ids={question.sourceIds} />
          </>
        )}
      </Pressable>
    </Screen>
  );
}

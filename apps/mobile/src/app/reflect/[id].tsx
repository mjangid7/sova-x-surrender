import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { engineQuestion, type Question } from "@surrender/shared/engine";
import { IconButton, Kicker, Pill, Serif, VoiceAnswer } from "@/components/kit";
import { Sources } from "@/components/sources";
import { Button } from "@/components/ui";
import { feedFor } from "@/learn/feed";
import { useLifeStage } from "@/lib/stage";
import { colors, font, space } from "@/lib/theme";
import { today } from "@/preview/content";
import { usePreview } from "@/preview/store";

const kindLabel: Record<Question["kind"], string> = {
  self: "Ask yourself",
  partner: "Ask your partner",
  date: "Ask on a date",
  family: "Talk it over with family",
  friends: "Ask a friend",
};

/** One question to sit with: answer it privately by voice or text, or take it to someone. */
export default function Reflect() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const question = engineQuestion(id ?? "");
  const { age, stage, look } = useLifeStage();
  const { state, update } = usePreview();
  const [text, setText] = useState(question ? (state.reflections[question.id]?.text ?? "") : "");
  const back = () => (router.canGoBack() ? router.back() : router.replace("/today"));
  if (!question)
    return (
      <SafeAreaView
        style={{ flex: 1, backgroundColor: colors.ground, padding: space.xl, gap: space.lg }}
      >
        <Serif>That question isn't here any more.</Serif>
        <Button label="Back" onPress={back} />
      </SafeAreaView>
    );
  const others = feedFor(age, stage, today()).questions.filter((q) => q.id !== question.id);
  const next = others.find((q) => !state.reflections[q.id]) ?? others[0];
  const answered = !!state.reflections[question.id];
  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: colors.ground }}
      edges={["top", "left", "right"]}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: space.lg, gap: space.lg, paddingBottom: space.xxl }}
      >
        <IconButton icon="back" label="Back" onPress={back} />
        <Kicker color={look.accent}>{kindLabel[question.kind]}</Kicker>
        <Serif size={26}>{question.text}</Serif>
        {question.hinglish && (
          <Text
            style={{
              fontFamily: font.body,
              fontSize: 15,
              fontStyle: "italic",
              color: colors.textSecondary,
            }}
          >
            {question.hinglish}
          </Text>
        )}
        <View style={{ flexDirection: "row", gap: 8 }}>
          <Pill label={question.topic} color={look.accent2} />
          <Pill label={["", "Light", "Real", "Deep"][question.depth] ?? ""} color={look.accent} />
        </View>
        <VoiceAnswer
          value={text}
          onChange={setText}
          placeholder="Say or type your answer. Only you see it."
        />
        <Button
          label={answered ? "Update my answer" : "Keep my answer"}
          disabled={!text.trim()}
          onPress={() =>
            update((s) => ({
              ...s,
              reflections: { ...s.reflections, [question.id]: { text: text.trim(), at: today() } },
            }))
          }
        />
        {answered && next && (
          <Button
            label="Next question"
            variant="quiet"
            onPress={() => router.replace({ pathname: "/reflect/[id]", params: { id: next.id } })}
          />
        )}
        <View
          style={{ backgroundColor: colors.surface, borderRadius: 22, padding: space.lg, gap: 6 }}
        >
          <Kicker color={colors.jade}>Why this question</Kicker>
          <Text style={{ fontFamily: font.body, fontSize: 15, lineHeight: 22, color: "#C9CFDA" }}>
            {question.why}
          </Text>
        </View>
        <Sources ids={question.sourceIds} />
      </ScrollView>
    </SafeAreaView>
  );
}

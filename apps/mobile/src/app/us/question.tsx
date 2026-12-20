import { useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { Serif, VoiceAnswer } from "@/components/kit";
import { Body, Button, Card, Field, Heading, Small } from "@/components/ui";
import { colors, space } from "@/lib/theme";
import {
  PARTNER,
  daysBetween,
  partnerAnswers,
  pastAnswers,
  questions,
  today,
} from "@/preview/content";
import { usePreview } from "@/preview/store";
import { ShareWithPartner } from "@/preview/chat-ui";
import { Callout, PreviewScreen } from "@/preview/ui";

/** The double-blind daily question (Closer, Knowly): answers unlock only when both reply. */
export default function Question() {
  const { state, update } = usePreview();
  const { voice } = useLocalSearchParams<{ voice?: string }>();
  const index = daysBetween("2026-01-01", today()) % questions.length;
  const [answer, setAnswer] = useState("");
  const [search, setSearch] = useState("");
  const fresh = state.questionDay === today();
  const mine = fresh ? state.questionAnswer : null;
  const both = fresh && !!mine && state.partnerAnswered;

  // The demo partner answers a moment after you do, so the reveal can be seen.
  useEffect(() => {
    if (!mine || both) return;
    const timer = setTimeout(() => update((s) => ({ ...s, partnerAnswered: true })), 2500);
    return () => clearTimeout(timer);
  }, [mine, both, update]);

  const archive = pastAnswers.filter((a) =>
    `${a.question} ${a.mine} ${a.theirs}`.toLowerCase().includes(search.toLowerCase()),
  );
  return (
    <PreviewScreen
      title="Today's question"
      who="shared"
      intro="Say it or type it. Nothing shows until you both answer."
    >
      <Card>
        <Serif size={24}>{questions[index] ?? ""}</Serif>
        {!mine ? (
          <>
            <Small>{PARTNER} has answered · hidden until you reply</Small>
            <VoiceAnswer value={answer} onChange={setAnswer} autoStart={voice === "1"} />
            <Button
              label="Lock in my answer"
              disabled={!answer.trim()}
              onPress={() =>
                update((s) => ({
                  ...s,
                  questionDay: today(),
                  questionAnswer: answer.trim(),
                  partnerAnswered: false,
                }))
              }
            />
          </>
        ) : both ? (
          <>
            <Callout title="You">
              <Body>{mine}</Body>
            </Callout>
            <Callout title={PARTNER} color={colors.accent}>
              <Body>{partnerAnswers[index]}</Body>
            </Callout>
            <ShareWithPartner
              label="Talk about it in chat"
              share="question"
              id={String(index)}
              quote={`My answer: ${mine}`}
            />
          </>
        ) : (
          <View style={{ flexDirection: "row", gap: space.sm, alignItems: "center" }}>
            <ActivityIndicator color={colors.primary} />
            <Small>Locked in. Waiting for {PARTNER}… you'll both be notified when it opens.</Small>
          </View>
        )}
      </Card>
      <Heading>Past answers</Heading>
      <Field label="Search" value={search} onChangeText={setSearch} />
      {archive.map((a) => (
        <Card key={a.day}>
          <Small>
            {new Date(`${a.day}T00:00:00`).toLocaleDateString("en-IN", {
              day: "numeric",
              month: "short",
            })}
          </Small>
          <Body>{a.question}</Body>
          <Small>You: {a.mine}</Small>
          <Small>
            {PARTNER}: {a.theirs}
          </Small>
        </Card>
      ))}
    </PreviewScreen>
  );
}

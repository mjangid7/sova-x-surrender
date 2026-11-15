import { useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { useRef, useState } from "react";
import { FlatList, KeyboardAvoidingView, Platform, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { format } from "@surrender/shared";
import { SharedBadge, SharedLine, usErrorText } from "@/components/us";
import { Body, Button, ErrorText, Small, Title, styles } from "@/components/ui";
import { useUsApi, type TopicLine, type TurnResult } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { useSpace, useSpaceLive, useTopic } from "@/lib/queries";
import { colors, space } from "@/lib/theme";

/**
 * A mediated conversation. Each partner finishes before the other responds; the mediator
 * streams its reply to whoever completed the round, and the other phone sees it through
 * Realtime within a second.
 */
export default function TopicScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { m } = useI18n();
  const t = m.us.topic;
  const api = useUsApi();
  const queryClient = useQueryClient();
  const spaceData = useSpace().data;
  useSpaceLive(spaceData?.space?.id);
  const partner = spaceData?.space?.partner?.name ?? "";
  const { data: topic } = useTopic(id ?? "");
  const [input, setInput] = useState("");
  const [pending, setPending] = useState<string | null>(null);
  const [streaming, setStreaming] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const list = useRef<FlatList<TopicLine>>(null);

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["us"] });

  async function after(result: TurnResult, message: string | null) {
    setStreaming(null);
    setPending(null);
    if (!result.ok) {
      if (result.flag) setNotice(result.flag.text);
      else {
        setNotice(usErrorText(m, result.error));
        if (message) setInput(message);
      }
    }
    await refresh();
  }

  async function send() {
    const message = input.trim();
    if (!api || !id || !message || streaming !== null) return;
    setInput("");
    setNotice(null);
    setPending(message);
    setStreaming("");
    let text = "";
    const result = await api.sendTopicMessage(id, message, (delta) => {
      text += delta;
      setStreaming(text);
    });
    await after(result, message);
  }

  async function retry() {
    if (!api || !id) return;
    setNotice(null);
    setStreaming("");
    let text = "";
    await after(
      await api.continueTopic(id, (delta) => {
        text += delta;
        setStreaming(text);
      }),
      null,
    );
  }

  if (!topic) return <SafeAreaView style={styles.screen} />;

  const lines: TopicLine[] = [
    ...topic.messages,
    ...(pending ? [{ id: "pending", author: "me" as const, text: pending, createdAt: "" }] : []),
    ...(streaming !== null
      ? [{ id: "streaming", author: "mediator" as const, text: streaming || "…", createdAt: "" }]
      : []),
  ];
  const stepName = t.steps[String(topic.step) as "1"];
  const open = topic.status === "open";

  return (
    <SafeAreaView style={styles.screen} edges={["top", "left", "right"]}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View style={{ paddingHorizontal: space.xl, paddingTop: space.xl, gap: space.sm }}>
          <Title>{topic.title}</Title>
          <Small>{format(t.stepOf, { step: topic.step, name: stepName })}</Small>
          <SharedBadge label={m.us.bothSee} />
        </View>
        <FlatList
          ref={list}
          data={lines}
          keyExtractor={(line) => line.id}
          contentContainerStyle={{ padding: space.xl, gap: space.md, flexGrow: 1 }}
          onContentSizeChange={() => list.current?.scrollToEnd({ animated: true })}
          renderItem={({ item }) => (
            <SharedLine
              author={item.author}
              who={item.author === "mediator" ? t.mediator : item.author === "me" ? t.you : partner}
              text={item.text}
              live={item.id === "streaming"}
            />
          )}
        />
        <View style={{ padding: space.lg, gap: space.sm, backgroundColor: colors.ground }}>
          {notice && <ErrorText>{notice}</ErrorText>}
          {topic.agreementId && (
            <Button
              label={topic.status === "agreed" ? t.agreed : t.viewDraft}
              onPress={() => router.push(`/us/agreement/${topic.agreementId}`)}
            />
          )}
          {topic.status === "paused" && (
            <>
              <Body muted>{t.paused}</Body>
              <Button
                label={t.resume}
                variant="quiet"
                onPress={() => void api?.setTopicStatus(topic.id, "resume").then(refresh)}
              />
            </>
          )}
          {topic.status === "closed" && <Body muted>{t.closed}</Body>}
          {open && topic.step < 5 && streaming === null && (
            <>
              {topic.turn === "partner" && (
                <Small>{format(t.partnerTurn, { name: partner })}</Small>
              )}
              {topic.turn === "mediator" && (
                <>
                  <Small>{t.mediatorTurn}</Small>
                  <Button label={t.retry} variant="quiet" onPress={() => void retry()} />
                </>
              )}
              {topic.turn === "me" && (
                <>
                  <Small>{t.yourTurn}</Small>
                  <View style={{ flexDirection: "row", gap: space.sm, alignItems: "flex-end" }}>
                    <TextInput
                      accessibilityLabel={t.placeholder}
                      placeholder={t.placeholder}
                      placeholderTextColor={colors.textSecondary}
                      value={input}
                      onChangeText={setInput}
                      multiline
                      maxLength={2000}
                      style={[
                        styles.input,
                        { flex: 1, maxHeight: 140, paddingTop: 14, fontSize: 16 },
                      ]}
                    />
                    <View style={{ width: 96 }}>
                      <Button label={t.send} onPress={() => void send()} disabled={!input.trim()} />
                    </View>
                  </View>
                </>
              )}
            </>
          )}
          {(topic.status === "open" || topic.status === "paused") && (
            <Button
              label={t.close}
              variant="quiet"
              onPress={() => void api?.setTopicStatus(topic.id, "close").then(refresh)}
            />
          )}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { FlatList, KeyboardAvoidingView, Platform, Text, TextInput, View } from "react-native";
import { config } from "@/lib/config";
import { CoachTools } from "@/preview/coach-tools";
import { SafeAreaView } from "react-native-safe-area-context";
import { format } from "@surrender/shared";
import { Body, Button, ErrorText, PrivateBadge, Small, Title, styles } from "@/components/ui";
import { useApi, type ChatLine } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { keys, useThreads } from "@/lib/queries";
import { colors, font, radius, space } from "@/lib/theme";

/** The private coach: one conversation at a time, streamed word by word. */
export default function Coach() {
  const { m } = useI18n();
  const t = m.me.coach;
  const api = useApi();
  const queryClient = useQueryClient();
  const { data: threads } = useThreads();
  const [threadId, setThreadId] = useState<string | null | undefined>(undefined);
  const [lines, setLines] = useState<ChatLine[]>([]);
  const [stopped, setStopped] = useState(false);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState<string | null>(null);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const list = useRef<FlatList<ChatLine>>(null);

  // Open the latest conversation, unless it has ended.
  useEffect(() => {
    if (threadId !== undefined || !threads) return;
    const latest = threads[0];
    setThreadId(latest && !latest.stopped ? latest.id : null);
  }, [threads, threadId]);

  useEffect(() => {
    if (!api || !threadId) return;
    let active = true;
    void api.getThread(threadId).then((thread) => {
      if (!active || !thread) return;
      setLines(thread.messages);
      setStopped(thread.stopped);
    });
    return () => {
      active = false;
    };
  }, [api, threadId]);

  async function send() {
    const message = input.trim();
    if (!api || !message || streaming !== null) return;
    setInput("");
    setNotice(null);
    const mine: ChatLine = { id: `local-${Date.now()}`, role: "member", text: message };
    setLines((l) => [...l, mine]);
    setStreaming("");
    let text = "";
    const result = await api.sendCoachMessage(message, threadId ?? null, (delta) => {
      text += delta;
      setStreaming(text);
    });
    setStreaming(null);
    if (result.ok) {
      setLines((l) => [...l, { id: `local-${Date.now()}-c`, role: "coach", text }]);
      setThreadId(result.threadId);
      setStopped(result.stopped);
      setRemaining(result.remaining);
      void queryClient.invalidateQueries({ queryKey: keys.threads });
    } else {
      setLines((l) => l.filter((line) => line !== mine));
      if (result.error === "daily_limit" || result.error === "under_18") {
        setNotice(result.text);
        setRemaining(0);
      } else if (result.error === "thread_stopped") setStopped(true);
      else {
        setInput(message);
        setNotice(m.me.tryAgain);
      }
    }
  }

  function startNew() {
    setThreadId(null);
    setLines([]);
    setStopped(false);
    setNotice(null);
  }

  const shown =
    streaming !== null
      ? [...lines, { id: "streaming", role: "coach" as const, text: streaming || "…" }]
      : lines;

  return (
    <SafeAreaView style={styles.screen} edges={["top", "left", "right"]}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View style={{ paddingHorizontal: space.xl, paddingTop: space.xl, gap: space.sm }}>
          <Title>{m.app.coachTitle}</Title>
          <View style={{ flexDirection: "row", gap: space.sm, flexWrap: "wrap" }}>
            <PrivateBadge label={m.me.onlyYou} />
            <Small>{t.notTherapist}</Small>
          </View>
          {config.previewEnabled && <CoachTools />}
        </View>
        <FlatList
          ref={list}
          data={shown}
          keyExtractor={(line) => line.id}
          contentContainerStyle={{ padding: space.xl, gap: space.md, flexGrow: 1 }}
          onContentSizeChange={() => list.current?.scrollToEnd({ animated: true })}
          ListEmptyComponent={<Body muted>{t.empty}</Body>}
          renderItem={({ item }) => (
            <View
              accessible
              accessibilityLabel={`${item.role === "member" ? t.you : t.coach}: ${item.text}`}
              accessibilityLiveRegion={item.id === "streaming" ? "polite" : "none"}
              style={{
                alignSelf: item.role === "member" ? "flex-end" : "flex-start",
                maxWidth: "85%",
                backgroundColor: item.role === "member" ? colors.primary : colors.surface,
                borderRadius: radius.lg,
                padding: space.lg,
              }}
            >
              <Text
                style={{
                  fontFamily: font.body,
                  fontSize: 16,
                  lineHeight: 23,
                  color: item.role === "member" ? colors.surface : colors.text,
                }}
              >
                {item.text}
              </Text>
            </View>
          )}
        />
        <View style={{ padding: space.lg, gap: space.sm, backgroundColor: colors.ground }}>
          {notice && <ErrorText>{notice}</ErrorText>}
          {stopped ? (
            <>
              <Body muted>{t.stopped}</Body>
              <Button label={t.newConversation} onPress={startNew} />
            </>
          ) : (
            <View style={{ flexDirection: "row", gap: space.sm, alignItems: "flex-end" }}>
              <TextInput
                accessibilityLabel={t.placeholder}
                placeholder={t.placeholder}
                placeholderTextColor={colors.textSecondary}
                value={input}
                onChangeText={setInput}
                multiline
                maxLength={4000}
                style={[styles.input, { flex: 1, maxHeight: 140, paddingTop: 14, fontSize: 16 }]}
              />
              <View style={{ width: 96 }}>
                <Button
                  label={t.send}
                  onPress={() => void send()}
                  busy={streaming !== null}
                  disabled={!input.trim() || remaining === 0}
                />
              </View>
            </View>
          )}
          {remaining !== null && remaining <= 6 && remaining > 0 && (
            <Small>{format(t.remaining, { count: remaining })}</Small>
          )}
          {lines.length > 0 && !stopped && (
            <Button label={t.newConversation} variant="quiet" onPress={startNew} />
          )}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

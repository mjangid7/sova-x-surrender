import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  Text,
  TextInput,
  View,
} from "react-native";
import { Icon } from "@/components/icons";
import { appendSpoken, useVoice } from "@/lib/voice";
import { format } from "@surrender/shared";
import { Body, Button, ErrorText, Small, styles } from "@/components/ui";
import { useApi, type ChatLine } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { keys, useThreads } from "@/lib/queries";
import { recoverExchange } from "@/lib/coach-recover";
import { confirmAction } from "@/lib/share";
import { colors, font, radius, space } from "@/lib/theme";

/**
 * The private coach: one conversation at a time, streamed word by word. Speak or type.
 * `empty` can be a function that gets `ask`, which fills the box with a starter.
 */
export function CoachChat({
  empty,
}: {
  empty?: ReactNode | ((ask: (text: string) => void) => ReactNode);
}) {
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
  const [showPast, setShowPast] = useState(false);
  const list = useRef<FlatList<ChatLine>>(null);
  const voice = useVoice((said) => setInput((v) => appendSpoken(v, said)));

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
    const linesBefore = lines.length;
    const sentAt = Date.now();
    setLines((l) => [...l, mine]);
    setStreaming("");
    let text = "";
    const result = await api.sendCoachMessage(message, threadId ?? null, (delta, replace) => {
      text = replace ? delta : text + delta;
      setStreaming(text);
    });
    setStreaming(null);
    // A dropped connection can follow a save: if the exchange was saved, show it rather
    // than put the message back, which would save it twice when resent.
    const recovered =
      !result.ok && result.error === "try_again"
        ? await recoverExchange(api, { threadId: threadId ?? null, message, linesBefore, sentAt })
        : null;
    if (recovered) {
      setLines(recovered.messages);
      setThreadId(recovered.threadId);
      void queryClient.invalidateQueries({ queryKey: keys.threads });
    } else if (result.ok) {
      setLines((l) => [...l, { id: `local-${Date.now()}-c`, role: "coach", text }]);
      setThreadId(result.threadId);
      setStopped(result.stopped);
      if (result.remaining !== null) setRemaining(result.remaining);
      void queryClient.invalidateQueries({ queryKey: keys.threads });
    } else {
      setLines((l) => l.filter((line) => line !== mine));
      if (
        result.error === "daily_limit" ||
        result.error === "paused" ||
        result.error === "under_18"
      ) {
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

  function open(id: string) {
    setShowPast(false);
    setNotice(null);
    setLines([]);
    setThreadId(id);
  }

  function remove(id: string) {
    confirmAction(t.deleteTitle, t.deleteBody, { cancel: t.cancel, confirm: t.delete }, () => {
      void (async () => {
        if (!api) return;
        try {
          await api.deleteThread(id);
          if (id === threadId) startNew();
          await queryClient.invalidateQueries({ queryKey: keys.threads });
        } catch {
          setNotice(m.me.tryAgain);
        }
      })();
    });
  }

  const past = (threads ?? []).filter((th) => th.id !== threadId);

  const shown =
    streaming !== null
      ? [...lines, { id: "streaming", role: "coach" as const, text: streaming || "…" }]
      : lines;

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <FlatList
        ref={list}
        data={shown}
        keyExtractor={(line) => line.id}
        contentContainerStyle={{ padding: space.xl, gap: space.md, flexGrow: 1 }}
        onContentSizeChange={() => list.current?.scrollToEnd({ animated: true })}
        ListEmptyComponent={
          // A View, not a fragment: FlatList passes onLayout to the empty component.
          typeof empty === "function" ? (
            <View>{empty(setInput)}</View>
          ) : empty ? (
            <View>{empty}</View>
          ) : (
            <Body muted>{t.empty}</Body>
          )
        }
        renderItem={({ item }) => (
          <View
            accessible
            accessibilityLabel={`${item.role === "member" ? t.you : t.coach}: ${item.text}`}
            accessibilityLiveRegion={item.id === "streaming" ? "polite" : "none"}
            style={{
              alignSelf: item.role === "member" ? "flex-end" : "flex-start",
              maxWidth: "85%",
              backgroundColor: item.role === "member" ? "#3A3218" : colors.surface,
              borderRadius: radius.lg,
              padding: space.lg,
            }}
          >
            <Text
              style={{
                fontFamily: font.body,
                fontSize: 16,
                lineHeight: 23,
                color: item.role === "member" ? "#F4E7BC" : colors.text,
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
              placeholder={voice.listening ? "Listening…" : t.placeholder}
              placeholderTextColor={colors.textSecondary}
              value={voice.listening ? appendSpoken(input, voice.interim) : input}
              onChangeText={setInput}
              editable={!voice.listening}
              multiline
              maxLength={4000}
              style={[
                styles.input,
                { flex: 1, maxHeight: 140, paddingTop: 14, fontSize: 16, borderRadius: 24 },
              ]}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={voice.listening ? "Stop listening" : "Speak instead of typing"}
              onPress={() => (voice.listening ? voice.stop() : voice.start())}
              style={{
                width: 52,
                height: 52,
                borderRadius: 26,
                backgroundColor: voice.listening ? colors.primary : colors.surfaceRaised,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Icon
                name={voice.listening ? "stop" : "mic"}
                color={voice.listening ? colors.onPrimary : colors.primary}
              />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t.send}
              disabled={!input.trim() || remaining === 0 || streaming !== null}
              onPress={() => void send()}
              style={{
                width: 52,
                height: 52,
                borderRadius: 26,
                backgroundColor: colors.primary,
                alignItems: "center",
                justifyContent: "center",
                opacity: !input.trim() || remaining === 0 || streaming !== null ? 0.4 : 1,
              }}
            >
              <Icon name="chevron" color={colors.onPrimary} stroke={2.6} />
            </Pressable>
          </View>
        )}
        {remaining !== null && remaining <= 6 && remaining > 0 && (
          <Small>{format(t.remaining, { count: remaining })}</Small>
        )}
        {lines.length > 0 && !stopped && (
          <Button label={t.newConversation} variant="quiet" onPress={startNew} />
        )}
        {(threads?.length ?? 0) > 0 && (
          <Button
            label={showPast ? t.hidePast : t.past}
            variant="quiet"
            onPress={() => setShowPast((v) => !v)}
          />
        )}
        {showPast && (
          <View style={{ gap: space.xs, maxHeight: 260 }}>
            {past.length === 0 && <Small>{t.noPast}</Small>}
            {past.slice(0, 20).map((th) => (
              <View
                key={th.id}
                style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}
              >
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${t.open}: ${new Date(th.lastMessageAt).toLocaleString("en-IN")}`}
                  onPress={() => open(th.id)}
                  style={{ flex: 1, paddingVertical: space.sm }}
                >
                  <Body>
                    {format(t.pastRow, {
                      date: new Date(th.lastMessageAt).toLocaleString("en-IN", {
                        day: "numeric",
                        month: "short",
                        hour: "numeric",
                        minute: "2-digit",
                      }),
                    })}
                  </Body>
                  {th.stopped && <Small>{t.ended}</Small>}
                </Pressable>
                <Button label={t.delete} variant="quiet" onPress={() => remove(th.id)} />
              </View>
            ))}
          </View>
        )}
      </View>
    </KeyboardAvoidingView>
  );
}

import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Icon } from "@/components/icons";
import { Initial, Kicker, noOutline } from "@/components/kit";
import { PageHero, SampleNote } from "@/components/page";
import { BackButton, Button, Glow, Screen, styles } from "@/components/ui";
import { config } from "@/lib/config";
import { useSpace } from "@/lib/queries";
import { colors, font, radius, space } from "@/lib/theme";
import { Bubble, LearningCardView, Receipt, TypingDots, dayLabel, timeOf } from "@/preview/chat-ui";
import { PARTNER } from "@/preview/content";
import {
  cardFor,
  defaultStarters,
  partnerReply,
  seedChat,
  soundsHeated,
  type ChatMessage,
  type Delivery,
  type LearningCard,
  type ShareKind,
} from "@/preview/partner-chat";
import { usePreview } from "@/preview/store";

type Params = {
  share?: ShareKind;
  id?: string;
  title?: string;
  quote?: string;
  /** "unpaired" shows the before-pairing screen, for the preview. */
  view?: string;
};

type Row =
  | { kind: "day"; key: string; label: string }
  | { kind: "msg"; key: string; message: ChatMessage; receipt: boolean };

const rank: Record<Delivery, number> = { sending: 0, sent: 1, delivered: 2, read: 3 };

/**
 * Partner chat: a private thread for the two of you, made for talking about something right
 * after learning it. Preview only: the partner is scripted and nothing leaves the phone.
 */
export default function PartnerChat() {
  const params = useLocalSearchParams<Params>();
  const { data } = useSpace();
  const realPartner = data?.space?.partner?.name;
  const unpaired = params.view === "unpaired" || (data !== undefined && !realPartner);
  const pending = useMemo(
    () => (params.share ? cardFor({ ...params, share: params.share }) : null),
    // The card is built once from what the screen was opened with.
    [params.share, params.id],
  );
  // Production guard (kill-list audit, issue #3): this screen's partner is scripted
  // sample data, so it is unreachable when preview is disabled (always, in store builds).
  if (!config.previewEnabled)
    return (
      <Screen>
        <PageHero title="Not available yet" intro="Partner chat is still being built." />
      </Screen>
    );
  if (unpaired) return <Unpaired card={pending} forced={params.view === "unpaired"} />;
  return <Thread partner={realPartner ?? PARTNER} initialCard={pending} />;
}

function Thread({ partner, initialCard }: { partner: string; initialCard: LearningCard | null }) {
  const { state, update } = usePreview();
  const messages = state.chat ?? seedChat();
  const [pending, setPending] = useState<LearningCard | null>(initialCard);
  const [input, setInput] = useState("");
  const [typing, setTyping] = useState(false);
  const [picking, setPicking] = useState<string | null>(null);
  const [nudge, setNudge] = useState(false);
  const list = useRef<FlatList<Row>>(null);

  // Keep the sample thread once opened, and mark everything as seen.
  useEffect(() => {
    update((s) => ({
      ...s,
      chat: s.chat ?? seedChat(),
      chatSeenAt: new Date().toISOString(),
    }));
  }, [messages.length, update]);

  const setChat = (change: (chat: ChatMessage[]) => ChatMessage[]) =>
    update((s) => ({ ...s, chat: change(s.chat ?? seedChat()) }));

  // The scripted partner: delivered, read, typing, then a reply tied to what was sent.
  const last = messages[messages.length - 1];
  const lastId = last?.from === "me" ? last.id : null;
  useEffect(() => {
    if (!lastId) return;
    const already = last?.status === "read";
    const timers: ReturnType<typeof setTimeout>[] = [];
    const after = (ms: number, fn: () => void) => timers.push(setTimeout(fn, ms));
    const mark = (status: Delivery) =>
      setChat((chat) =>
        chat.map((m) =>
          m.from === "me" && rank[m.status ?? "read"] < rank[status] ? { ...m, status } : m,
        ),
      );
    let t = 0;
    if (!already) {
      after((t += 400), () => mark("sent"));
      after((t += 700), () => mark("delivered"));
      after((t += 1000), () => {
        mark("read");
        // A heart on a shared card, the way a partner would.
        setChat((chat) => {
          const i = trailingMine(chat).findLast((m) => m.card);
          return chat.map((m) =>
            m.id === i?.id ? { ...m, reactions: { ...m.reactions, partner: "♥" } } : m,
          );
        });
      });
    }
    after((t += 600), () => setTyping(true));
    after(t + 1600, () => {
      setTyping(false);
      setChat((chat) => {
        const mine = trailingMine(chat);
        const about = mine.findLast((m) => m.card) ?? mine[mine.length - 1];
        if (!about) return chat;
        const count = chat.filter((m) => m.from === "partner").length;
        return [
          ...chat,
          {
            id: `p${Date.now()}`,
            from: "partner",
            text: partnerReply(about, count),
            at: new Date().toISOString(),
          },
        ];
      });
    });
    return () => {
      timers.forEach(clearTimeout);
      setTyping(false);
    };
    // Runs again only when I send something new.
  }, [lastId]);

  function send(text = input) {
    const body = text.trim();
    if (!body && !pending) return;
    if (soundsHeated(body) && !nudge) {
      setNudge(true);
      return;
    }
    const message: ChatMessage = {
      id: `m${Date.now()}`,
      from: "me",
      at: new Date().toISOString(),
      status: "sending",
      ...(body ? { text: body } : {}),
      ...(pending ? { card: pending } : {}),
    };
    setChat((chat) => [...chat, message]);
    setInput("");
    setPending(null);
    setNudge(false);
  }

  function react(id: string, emoji: string) {
    setChat((chat) =>
      chat.map((m) => {
        if (m.id !== id) return m;
        const { me: current, ...rest } = m.reactions ?? {};
        return { ...m, reactions: current === emoji ? rest : { ...rest, me: emoji } };
      }),
    );
    setPicking(null);
  }

  const rows = useMemo(() => toRows(messages), [messages]);
  const recentCard = messages.slice(-3).findLast((m) => m.card)?.card;
  const starters = pending?.starters ?? recentCard?.starters ?? defaultStarters;

  return (
    <SafeAreaView style={styles.screen} edges={["top", "left", "right", "bottom"]}>
      <Glow color={colors.rose} height={220} />
      <Header partner={partner} typing={typing} />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <FlatList
          ref={list}
          data={rows}
          keyExtractor={(r) => r.key}
          contentContainerStyle={{ padding: space.lg, gap: space.md, flexGrow: 1 }}
          onContentSizeChange={() => list.current?.scrollToEnd({ animated: true })}
          onScrollBeginDrag={() => setPicking(null)}
          keyboardShouldPersistTaps="handled"
          ListHeaderComponent={<Privacy partner={partner} />}
          ListEmptyComponent={<Empty partner={partner} />}
          ListFooterComponent={typing ? <TypingDots name={partner} /> : undefined}
          renderItem={({ item }) =>
            item.kind === "day" ? (
              <Text
                style={{
                  alignSelf: "center",
                  fontFamily: font.bodySemibold,
                  fontSize: 12,
                  color: colors.textSecondary,
                  paddingVertical: 4,
                }}
              >
                {item.label}
              </Text>
            ) : (
              <View style={{ gap: 4 }}>
                <Bubble
                  message={item.message}
                  partner={partner}
                  picking={picking === item.message.id}
                  onLongPress={() =>
                    setPicking(picking === item.message.id ? null : item.message.id)
                  }
                  onReact={(e) => react(item.message.id, e)}
                />
                {item.receipt && item.message.status && (
                  <Receipt status={item.message.status} at={item.message.at} />
                )}
              </View>
            )
          }
        />

        <View style={{ paddingHorizontal: space.lg, paddingBottom: space.sm, gap: space.sm }}>
          {nudge && (
            <Nudge
              onEdit={() => setNudge(false)}
              onSend={() => send()}
              onCoach={() => router.push("/coach/reply")}
            />
          )}
          {pending && <LearningCardView card={pending} compact onRemove={() => setPending(null)} />}
          {!input && !nudge && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ gap: space.sm }}
            >
              {starters.map((s) => (
                <Pressable
                  key={s}
                  accessibilityRole="button"
                  accessibilityLabel={pending ? `Add: ${s}` : `Send: ${s}`}
                  onPress={() => (pending ? setInput(s) : send(s))}
                  style={({ pressed }) => ({
                    borderRadius: radius.pill,
                    borderWidth: 1,
                    borderColor: `${colors.rose}66`,
                    backgroundColor: `${colors.rose}14`,
                    paddingHorizontal: 14,
                    paddingVertical: 8,
                    opacity: pressed ? 0.7 : 1,
                  })}
                >
                  <Text style={{ fontFamily: font.bodyMedium, fontSize: 14, color: colors.text }}>
                    {s}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          )}
          <View style={{ flexDirection: "row", gap: space.sm, alignItems: "flex-end" }}>
            <TextInput
              accessibilityLabel={`Message ${partner}`}
              placeholder={pending ? "Add a few words (optional)" : `Message ${partner}`}
              placeholderTextColor={colors.textSecondary}
              value={input}
              onChangeText={(v) => {
                setInput(v);
                if (nudge) setNudge(false);
              }}
              multiline
              maxLength={2000}
              style={[
                styles.input,
                noOutline,
                {
                  flex: 1,
                  minHeight: 50,
                  maxHeight: 130,
                  paddingTop: 13,
                  fontSize: 16,
                  borderRadius: 25,
                },
              ]}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Send"
              disabled={!input.trim() && !pending}
              onPress={() => send()}
              style={{
                width: 50,
                height: 50,
                borderRadius: 25,
                backgroundColor: colors.primary,
                alignItems: "center",
                justifyContent: "center",
                opacity: !input.trim() && !pending ? 0.4 : 1,
              }}
            >
              <Icon name="chevron" color={colors.onPrimary} stroke={2.6} />
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/** My messages since the partner last spoke. */
function trailingMine(chat: ChatMessage[]): ChatMessage[] {
  const out: ChatMessage[] = [];
  for (let i = chat.length - 1; i >= 0; i--) {
    const m = chat[i];
    if (!m || m.from !== "me") break;
    out.unshift(m);
  }
  return out;
}

function toRows(messages: ChatMessage[]): Row[] {
  const rows: Row[] = [];
  let lastDay = "";
  const lastMine = messages.findLast((m) => m.from === "me")?.id;
  for (const m of messages) {
    const day = dayLabel(m.at);
    if (day !== lastDay) {
      rows.push({ kind: "day", key: `d-${m.id}`, label: `${day} · ${timeOf(m.at)}` });
      lastDay = day;
    }
    rows.push({ kind: "msg", key: m.id, message: m, receipt: m.id === lastMine });
  }
  return rows;
}

function Header({ partner, typing }: { partner: string; typing: boolean }) {
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: space.md,
        paddingHorizontal: space.lg,
        paddingVertical: space.sm,
        borderBottomWidth: 1,
        borderColor: colors.line,
      }}
    >
      <BackButton fallback="/us" />
      <View>
        <Initial name={partner} color={colors.rose} size={40} />
        <View
          style={{
            position: "absolute",
            right: -1,
            bottom: -1,
            width: 12,
            height: 12,
            borderRadius: 6,
            backgroundColor: colors.jade,
            borderWidth: 2,
            borderColor: colors.ground,
          }}
        />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: font.headingBold, fontSize: 18, color: colors.text }}>
          {partner}
        </Text>
        <Text
          accessibilityLiveRegion="polite"
          style={{
            fontFamily: font.body,
            fontSize: 13,
            color: typing ? colors.rose : colors.jade,
          }}
        >
          {typing ? "typing…" : "Online"}
        </Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Feeling heated? Calm down first"
        onPress={() => router.push("/coach/calm")}
        hitSlop={8}
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 6,
          backgroundColor: "rgba(255,255,255,0.07)",
          borderRadius: radius.pill,
          paddingHorizontal: 12,
          paddingVertical: 8,
        }}
      >
        <Icon name="wind" size={15} color={colors.jade} />
        <Text style={{ fontFamily: font.bodySemibold, fontSize: 13, color: colors.text }}>
          Pause
        </Text>
      </Pressable>
    </View>
  );
}

function Privacy({ partner }: { partner: string }) {
  return (
    <View style={{ alignItems: "center", gap: 6, paddingBottom: space.sm }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
        <Icon name="lock" size={13} color={colors.textSecondary} />
        <Text style={{ fontFamily: font.body, fontSize: 12, color: colors.textSecondary }}>
          Only you and {partner} can read this. Coach doesn't.
        </Text>
      </View>
      <Pressable accessibilityRole="link" onPress={() => router.setParams({ view: "unpaired" })}>
        <Text style={{ fontFamily: font.body, fontSize: 12, color: "#6F7A8C" }}>
          Preview · sample chat. See the unpaired view
        </Text>
      </Pressable>
    </View>
  );
}

function Empty({ partner }: { partner: string }) {
  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: space.sm }}>
      <Icon name="chat" size={36} color={colors.rose} />
      <Text style={{ fontFamily: font.headingBold, fontSize: 18, color: colors.text }}>
        Start with something small
      </Text>
      <Text
        style={{
          fontFamily: font.body,
          fontSize: 15,
          color: colors.textSecondary,
          textAlign: "center",
        }}
      >
        Share a story you read, or tap a line below to say hi to {partner}.
      </Text>
    </View>
  );
}

/** A gentle check before sending something that may land as blame. Never blocks. */
function Nudge(props: { onEdit(): void; onSend(): void; onCoach(): void }) {
  return (
    <View
      accessibilityLiveRegion="polite"
      style={{
        backgroundColor: colors.toDiscussBackground,
        borderRadius: 18,
        padding: space.md,
        gap: space.sm,
      }}
    >
      <Kicker color={colors.toDiscuss}>This might land as blame</Kicker>
      <Text style={{ fontFamily: font.body, fontSize: 14, lineHeight: 20, color: colors.text }}>
        Words like “always” and “never” tend to start a defence. Try “I feel … when …” instead.
      </Text>
      <View style={{ flexDirection: "row", gap: space.sm, flexWrap: "wrap" }}>
        <SmallButton label="Edit it" onPress={props.onEdit} />
        <SmallButton label="Help me say it" onPress={props.onCoach} />
        <SmallButton label="Send anyway" onPress={props.onSend} quiet />
      </View>
    </View>
  );
}

function SmallButton(props: { label: string; onPress(): void; quiet?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={props.onPress}
      style={({ pressed }) => ({
        borderRadius: radius.pill,
        backgroundColor: props.quiet ? "transparent" : `${colors.toDiscuss}29`,
        paddingHorizontal: 14,
        paddingVertical: 8,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <Text style={{ fontFamily: font.bodySemibold, fontSize: 14, color: colors.toDiscuss }}>
        {props.label}
      </Text>
    </Pressable>
  );
}

/** Before pairing: what chat is for, a glimpse of it, and the invite. */
function Unpaired({ card, forced }: { card: LearningCard | null; forced: boolean }) {
  return (
    <Screen>
      <PageHero
        title="Chat opens when your partner joins"
        intro="A private thread for just the two of you, to talk about what you're learning while it's still fresh."
        who="shared"
        icon="chat"
      />
      <View style={{ gap: space.sm, opacity: 0.55 }} aria-hidden>
        <Ghost side="left" text="Read this on the train. It's so us 😅" />
        <Ghost side="right" text="Ha. Phones in the basket tonight?" />
        <Ghost side="left" text="Deal ♥" />
      </View>
      {card && (
        <View style={{ gap: space.sm }}>
          <Kicker>Ready to share</Kicker>
          <LearningCardView card={card} compact />
          <Text style={{ fontFamily: font.body, fontSize: 13, color: colors.textSecondary }}>
            This card will be the first thing they see when they join.
          </Text>
        </View>
      )}
      <View style={{ flex: 1 }} />
      <Button label="Invite your partner" icon="letter" onPress={() => router.push("/us/invite")} />
      {forced && (
        <Button
          label="Back to the sample chat"
          variant="quiet"
          onPress={() => router.setParams({ view: "" })}
        />
      )}
      <SampleNote />
    </Screen>
  );
}

function Ghost({ side, text }: { side: "left" | "right"; text: string }) {
  return (
    <View
      style={{
        alignSelf: side === "right" ? "flex-end" : "flex-start",
        backgroundColor: side === "right" ? "#3A3218" : colors.surface,
        borderRadius: 20,
        paddingHorizontal: 14,
        paddingVertical: 10,
        maxWidth: "80%",
      }}
    >
      <Text style={{ fontFamily: font.body, fontSize: 15, color: colors.text }}>{text}</Text>
    </View>
  );
}

import { router } from "expo-router";
import { useEffect, useRef } from "react";
import { Animated, Pressable, Text, View } from "react-native";
import { Icon } from "@/components/icons";
import { Initial, Kicker } from "@/components/kit";
import { Button } from "@/components/ui";
import { config } from "@/lib/config";
import { colors, font, radius, space } from "@/lib/theme";
import { PARTNER } from "./content";
import {
  REACTIONS,
  chatHref,
  seedChat,
  type ChatMessage,
  type Delivery,
  type LearningCard,
  type ShareParams,
} from "./partner-chat";
import { usePreview } from "./store";

const ME_BUBBLE = "#3A3218";
const ME_TEXT = "#F4E7BC";

export function timeOf(iso: string): string {
  return new Date(iso).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
}

export function dayLabel(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const days = Math.round(
    (new Date(now.toDateString()).getTime() - new Date(d.toDateString()).getTime()) / 86_400_000,
  );
  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  return d.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "short" });
}

/** "Share with Meera": opens the chat with a card of what was just learned. Preview only. */
export function ShareWithPartner(props: ShareParams & { label?: string }) {
  if (!config.previewEnabled) return null;
  const { label, ...params } = props;
  return (
    <Button
      label={label ?? `Share with ${PARTNER}`}
      variant="quiet"
      icon="heart"
      onPress={() => router.push(chatHref(params))}
    />
  );
}

/** The quoted lesson inside a message, or above the composer before sending. */
export function LearningCardView(props: {
  card: LearningCard;
  mine?: boolean;
  onRemove?(): void;
  compact?: boolean;
}) {
  const { card } = props;
  return (
    <View
      accessible
      accessibilityLabel={`${card.kicker}. ${card.title}. ${card.quote}`}
      style={{
        backgroundColor: props.mine ? "rgba(0,0,0,0.22)" : colors.surfaceRaised,
        borderRadius: 18,
        borderLeftWidth: 3,
        borderLeftColor: card.color,
        padding: space.md,
        gap: 6,
        minWidth: 220,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <View
          style={{
            width: 26,
            height: 26,
            borderRadius: 9,
            backgroundColor: `${card.color}29`,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Icon name={card.icon} size={15} color={card.color} />
        </View>
        <View style={{ flex: 1 }}>
          <Kicker color={card.color}>{card.kicker}</Kicker>
        </View>
        {props.onRemove && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Remove the card"
            hitSlop={10}
            onPress={props.onRemove}
          >
            <Icon name="close" size={16} color={colors.textSecondary} />
          </Pressable>
        )}
      </View>
      <Text
        style={{ fontFamily: font.headingBold, fontSize: 16, lineHeight: 21, color: colors.text }}
      >
        {card.title}
      </Text>
      {!!card.quote && (
        <Text
          numberOfLines={props.compact ? 2 : 5}
          style={{ fontFamily: font.serif, fontSize: 15, lineHeight: 21, color: "#D9DEE7" }}
        >
          {card.quote}
        </Text>
      )}
      {card.note && !props.compact && (
        <Text
          style={{
            fontFamily: font.body,
            fontSize: 13,
            lineHeight: 18,
            color: colors.textSecondary,
          }}
        >
          {card.kind === "story" ? `Try this week: ${card.note}` : card.note}
        </Text>
      )}
      {card.href && !props.onRemove && (
        <Pressable
          accessibilityRole="link"
          onPress={() => router.push(card.href as never)}
          style={{ flexDirection: "row", alignItems: "center", gap: 4, paddingTop: 2 }}
        >
          <Text style={{ fontFamily: font.bodySemibold, fontSize: 13, color: card.color }}>
            Open
          </Text>
          <Icon name="chevron" size={13} color={card.color} />
        </Pressable>
      )}
    </View>
  );
}

/** One message: text and/or a learning card, its reactions, and the reaction picker. */
export function Bubble(props: {
  message: ChatMessage;
  partner: string;
  picking: boolean;
  onLongPress(): void;
  onReact(emoji: string): void;
}) {
  const { message: msg } = props;
  const mine = msg.from === "me";
  const reactions = [msg.reactions?.me, msg.reactions?.partner].filter(Boolean) as string[];
  return (
    <View style={{ alignItems: mine ? "flex-end" : "flex-start", gap: 4 }}>
      {props.picking && (
        <View
          style={{
            flexDirection: "row",
            gap: 4,
            backgroundColor: colors.surfaceRaised,
            borderRadius: radius.pill,
            padding: 6,
            borderWidth: 1,
            borderColor: colors.line,
          }}
        >
          {REACTIONS.map((e) => (
            <Pressable
              key={e}
              accessibilityRole="button"
              accessibilityLabel={`React ${e}`}
              onPress={() => props.onReact(e)}
              style={{
                width: 38,
                height: 38,
                borderRadius: 19,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: msg.reactions?.me === e ? `${colors.primary}33` : "transparent",
              }}
            >
              <Text style={{ fontSize: 20, color: colors.rose }}>{e}</Text>
            </Pressable>
          ))}
        </View>
      )}
      <Pressable
        accessibilityRole="text"
        accessibilityHint="Long press to react"
        accessibilityLabel={`${mine ? "You" : props.partner}: ${msg.text ?? ""}`}
        onLongPress={props.onLongPress}
        delayLongPress={300}
        style={{
          maxWidth: "86%",
          backgroundColor: mine ? ME_BUBBLE : colors.surface,
          borderRadius: 22,
          borderBottomRightRadius: mine ? 6 : 22,
          borderBottomLeftRadius: mine ? 22 : 6,
          padding: msg.card ? 8 : 0,
          gap: 8,
        }}
      >
        {msg.card && <LearningCardView card={msg.card} mine={mine} />}
        {msg.text && (
          <Text
            style={{
              fontFamily: font.body,
              fontSize: 16,
              lineHeight: 22,
              color: mine ? ME_TEXT : colors.text,
              paddingHorizontal: msg.card ? 8 : 14,
              paddingTop: msg.card ? 0 : 10,
              paddingBottom: msg.card ? 6 : 10,
            }}
          >
            {msg.text}
          </Text>
        )}
      </Pressable>
      {reactions.length > 0 && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Reactions: ${reactions.join(" ")}`}
          onPress={props.onLongPress}
          style={{
            flexDirection: "row",
            gap: 2,
            marginTop: -10,
            marginHorizontal: 10,
            backgroundColor: colors.surfaceRaised,
            borderRadius: radius.pill,
            borderWidth: 2,
            borderColor: colors.ground,
            paddingHorizontal: 6,
            paddingVertical: 1,
          }}
        >
          {reactions.map((r, i) => (
            <Text key={i} style={{ fontSize: 13, color: colors.rose }}>
              {r}
            </Text>
          ))}
        </Pressable>
      )}
    </View>
  );
}

/** Under my latest message: sent, delivered, or read with the time. */
export function Receipt({ status, at }: { status: Delivery; at: string }) {
  const read = status === "read";
  const label =
    status === "sending"
      ? "Sending…"
      : status === "sent"
        ? "Sent"
        : status === "delivered"
          ? "Delivered"
          : `Read ${timeOf(at)}`;
  return (
    <View
      accessibilityLiveRegion="polite"
      style={{ flexDirection: "row", alignSelf: "flex-end", alignItems: "center", gap: 2 }}
    >
      {status !== "sending" && (
        <View style={{ flexDirection: "row" }}>
          <Icon name="check" size={13} color={read ? colors.jade : colors.textSecondary} />
          {status !== "sent" && (
            <View style={{ marginLeft: -7 }}>
              <Icon name="check" size={13} color={read ? colors.jade : colors.textSecondary} />
            </View>
          )}
        </View>
      )}
      <Text
        style={{
          fontFamily: font.body,
          fontSize: 12,
          color: read ? colors.jade : colors.textSecondary,
        }}
      >
        {label}
      </Text>
    </View>
  );
}

/** Three dots that rise and fall while the partner types. */
export function TypingDots({ name }: { name: string }) {
  const dots = useRef([0, 1, 2].map(() => new Animated.Value(0))).current;
  useEffect(() => {
    const loops = dots.map((v, i) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(i * 150),
          Animated.timing(v, { toValue: 1, duration: 300, useNativeDriver: true }),
          Animated.timing(v, { toValue: 0, duration: 300, useNativeDriver: true }),
          Animated.delay((2 - i) * 150),
        ]),
      ),
    );
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [dots]);
  return (
    <View
      accessible
      accessibilityLabel={`${name} is typing`}
      accessibilityLiveRegion="polite"
      style={{
        alignSelf: "flex-start",
        flexDirection: "row",
        gap: 5,
        backgroundColor: colors.surface,
        borderRadius: 22,
        borderBottomLeftRadius: 6,
        paddingHorizontal: 16,
        paddingVertical: 14,
      }}
    >
      {dots.map((v, i) => (
        <Animated.View
          key={i}
          style={{
            width: 8,
            height: 8,
            borderRadius: 4,
            backgroundColor: colors.rose,
            opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.35, 1] }),
            transform: [
              { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, -4] }) },
            ],
          }}
        />
      ))}
    </View>
  );
}

/** The row on Us that opens the chat: last message and how many are unread. */
export function ChatEntry() {
  const { state } = usePreview();
  const messages = state.chat ?? seedChat();
  const last = messages[messages.length - 1];
  const seen = state.chatSeenAt ? Date.parse(state.chatSeenAt) : 0;
  const unread = messages.filter((m) => m.from === "partner" && Date.parse(m.at) > seen).length;
  const preview = last
    ? `${last.from === "me" ? "You: " : ""}${last.text ?? last.card?.title ?? ""}`
    : "Say hello";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Chat with ${PARTNER}. ${unread ? `${unread} unread. ` : ""}${preview}`}
      onPress={() => router.push(chatHref())}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: space.md,
        backgroundColor: colors.surface,
        borderRadius: 20,
        padding: space.md,
        opacity: pressed ? 0.75 : 1,
      })}
    >
      <View>
        <Initial name={PARTNER} color={colors.rose} size={44} />
        <View
          style={{
            position: "absolute",
            right: 0,
            bottom: 0,
            width: 12,
            height: 12,
            borderRadius: 6,
            backgroundColor: colors.jade,
            borderWidth: 2,
            borderColor: colors.surface,
          }}
        />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
          <Text style={{ fontFamily: font.bodySemibold, fontSize: 16, color: colors.text }}>
            Chat with {PARTNER}
          </Text>
          {last && (
            <Text style={{ fontFamily: font.body, fontSize: 12, color: colors.textSecondary }}>
              {timeOf(last.at)}
            </Text>
          )}
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
          <Text
            numberOfLines={1}
            style={{
              flex: 1,
              fontFamily: unread ? font.bodySemibold : font.body,
              fontSize: 14,
              color: unread ? colors.text : colors.textSecondary,
            }}
          >
            {preview}
          </Text>
          {unread > 0 && (
            <View
              style={{
                minWidth: 22,
                height: 22,
                borderRadius: 11,
                paddingHorizontal: 6,
                backgroundColor: colors.rose,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Text style={{ fontFamily: font.bodySemibold, fontSize: 12, color: colors.onAccent }}>
                {unread}
              </Text>
            </View>
          )}
        </View>
      </View>
    </Pressable>
  );
}

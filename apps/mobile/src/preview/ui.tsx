import { router, type Href } from "expo-router";
import { useState, type ReactNode } from "react";
import { Animated, Pressable, Text, View } from "react-native";
import { Icon, type IconName } from "@/components/icons";
import { PageHero, SampleNote, Steps } from "@/components/page";
import { BackButton, Screen, Small, styles, usePressScale } from "@/components/ui";
import { config } from "@/lib/config";
import { useLook } from "@/lib/look-context";
import { colors, font, radius, space } from "@/lib/theme";
import { dayOffset, today } from "../lib/dates";

/** Marks every preview screen, so sample data is never mistaken for real data. */
export function PreviewNote({ text = "Preview · sample data" }: { text?: string }) {
  return (
    <Text
      style={{
        alignSelf: "flex-start",
        fontFamily: font.bodySemibold,
        fontSize: 12,
        color: colors.toDiscuss,
        backgroundColor: colors.toDiscussBackground,
        borderRadius: radius.pill,
        paddingHorizontal: space.md,
        paddingVertical: 3,
        overflow: "hidden",
      }}
    >
      {text}
    </Text>
  );
}

/** Kept for screens that place their own back control. */
export function BackLink() {
  return <BackButton />;
}

/** A preview screen: back button, the page's picture and name, and who sees it. */
export function PreviewScreen(props: {
  title: string;
  who?: "private" | "shared" | "circle";
  intro?: string;
  /** For flows: shows "step 2 of 5" as a bar. */
  steps?: { current: number; total: number };
  children: ReactNode;
}) {
  // Production guard (kill-list audit, issue #3): preview screens render sample data,
  // so they are unreachable when preview is disabled (always, in store builds) —
  // including by deep link. Children are not rendered, so no sample data is read.
  if (!config.previewEnabled)
    return (
      <Screen>
        <PageHero title="Not available yet" intro="This part of SOVA is still being built." />
      </Screen>
    );
  return (
    <Screen>
      {props.steps && <Steps current={props.steps.current} total={props.steps.total} />}
      <PageHero title={props.title} intro={props.intro} who={props.who} />
      {props.children}
      <SampleNote />
    </Screen>
  );
}

const glyphs: Record<string, IconName> = {
  "♡": "heart",
  "⌂": "home",
  "❦": "flower",
  "✎": "letter",
  "◷": "clock",
  "≋": "wind",
  "🎲": "dice",
  "🎙": "mic",
  "⧉": "quote",
  "➝": "target",
  "✺": "compass",
  "✧": "sparkle",
  "✦": "compass",
  "★": "flame",
  "☁": "moon",
  "◔": "clock",
  "◐": "moon",
  "◉": "people",
  "▤": "book",
  "▣": "deal",
  "⇢": "trip",
  "↺": "calendar",
};

function iconOf(icon: string): IconName {
  return glyphs[icon] ?? (icon as IconName);
}

/** A row that opens another screen: an icon tile, a title and one line. */
export function LinkRow(props: {
  icon: IconName | string;
  title: string;
  detail?: string;
  href: Href;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={props.detail ? `${props.title}. ${props.detail}` : props.title}
      onPress={() => router.push(props.href)}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: space.md,
        paddingVertical: space.sm,
        opacity: pressed ? 0.6 : 1,
      })}
    >
      <View
        style={{
          width: 44,
          height: 44,
          borderRadius: 14,
          backgroundColor: colors.surfaceRaised,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Icon name={iconOf(props.icon)} size={20} color={colors.primary} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: font.bodySemibold, fontSize: 16, color: colors.text }}>
          {props.title}
        </Text>
        {props.detail && <Small>{props.detail}</Small>}
      </View>
      <Icon name="chevron" size={18} color={colors.textSecondary} />
    </Pressable>
  );
}

/** A tappable chip, used for presets, filters and multi-choice answers. */
export function Chip(props: { label: string; selected?: boolean; onPress(): void }) {
  const look = useLook();
  const press = usePressScale(0.95);
  return (
    <Animated.View style={{ transform: [{ scale: press.scale }] }}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ selected: !!props.selected }}
        onPress={props.onPress}
        onPressIn={press.onPressIn}
        onPressOut={press.onPressOut}
        style={{
          minHeight: 44,
          flexDirection: "row",
          alignItems: "center",
          gap: 6,
          borderRadius: radius.pill,
          borderWidth: 1.5,
          borderColor: props.selected ? look.accent : "rgba(255,255,255,0.14)",
          backgroundColor: props.selected ? look.accent : "rgba(255,255,255,0.05)",
          paddingHorizontal: space.lg,
        }}
      >
        {props.selected && <Icon name="check" size={14} color={look.onAccent} stroke={3} />}
        <Text
          style={{
            fontFamily: font.bodySemibold,
            fontSize: 15,
            color: props.selected ? look.onAccent : colors.text,
          }}
        >
          {props.label}
        </Text>
      </Pressable>
    </Animated.View>
  );
}

export function Chips({ children }: { children: ReactNode }) {
  return <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>{children}</View>;
}

export function Tag({
  text,
  tone = "discuss",
}: {
  text: string;
  tone?: "discuss" | "aligned" | "primary";
}) {
  const palette =
    tone === "aligned"
      ? { fg: colors.aligned, bg: colors.alignedBackground }
      : tone === "primary"
        ? { fg: colors.surface, bg: colors.primary }
        : { fg: colors.toDiscuss, bg: colors.toDiscussBackground };
  return (
    <Text
      style={{
        alignSelf: "flex-start",
        fontFamily: font.bodySemibold,
        fontSize: 12,
        color: palette.fg,
        backgroundColor: palette.bg,
        borderRadius: radius.pill,
        paddingHorizontal: space.sm,
        paddingVertical: 2,
        overflow: "hidden",
      }}
    >
      {text}
    </Text>
  );
}

/** A horizontal bar for a value out of a maximum. */
export function Bar(props: { value: number; max: number; color?: string; label?: string }) {
  const pct = Math.max(0, Math.min(1, props.max ? props.value / props.max : 0));
  return (
    <View accessible accessibilityLabel={props.label} style={{ gap: 4 }}>
      <View style={{ height: 10, borderRadius: radius.pill, backgroundColor: colors.ground }}>
        <View
          style={{
            width: `${pct * 100}%`,
            height: 10,
            borderRadius: radius.pill,
            backgroundColor: props.color ?? colors.primary,
          }}
        />
      </View>
    </View>
  );
}

/** A GitHub-style grid of practice days: one column per week, newest on the right. */
export function Heatmap({ days, weeks = 18 }: { days: Iterable<string>; weeks?: number }) {
  const set = new Set(days);
  const now = today();
  const dow = new Date(`${now}T00:00:00Z`).getUTCDay();
  const columns: string[][] = [];
  for (let w = weeks - 1; w >= 0; w--) {
    const col: string[] = [];
    for (let d = 0; d < 7; d++) col.push(dayOffset(-(w * 7 + dow - d)));
    columns.push(col);
  }
  const count = columns.flat().filter((d) => set.has(d)).length;
  return (
    <View accessible accessibilityLabel={`${count} practice days in the last ${weeks} weeks`}>
      <View style={{ flexDirection: "row", gap: 3 }}>
        {columns.map((col, i) => (
          <View key={i} style={{ gap: 3 }}>
            {col.map((d) => (
              <View
                key={d}
                style={{
                  width: 12,
                  height: 12,
                  borderRadius: 3,
                  backgroundColor:
                    d > now
                      ? "transparent"
                      : set.has(d)
                        ? colors.aligned
                        : colors.alignedBackground,
                }}
              />
            ))}
          </View>
        ))}
      </View>
    </View>
  );
}

/** Consecutive practice days, forgiving one missed day in any seven (a "rest day"). */
export function forgivingStreak(days: Iterable<string>): { days: number; restUsed: number } {
  const set = new Set(days);
  let day = set.has(today()) ? today() : dayOffset(-1);
  let count = 0;
  let restUsed = 0;
  let sinceRest = 7;
  for (let i = 0; i < 400; i++) {
    if (set.has(day)) {
      count++;
      sinceRest++;
    } else if (sinceRest >= 7 && set.has(dayOffset(-1, day))) {
      restUsed++;
      sinceRest = 0;
    } else break;
    day = dayOffset(-1, day);
  }
  return { days: count, restUsed };
}

/** A soft card with a coloured left edge, for coach and mediator output. */
export function Callout(props: { title?: string; children: ReactNode; color?: string }) {
  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.surfaceRaised,
          gap: space.sm,
        },
      ]}
    >
      {props.title && (
        <Text
          style={{
            fontFamily: font.bodySemibold,
            fontSize: 12,
            letterSpacing: 1,
            textTransform: "uppercase",
            color: props.color ?? colors.aligned,
          }}
        >
          {props.title}
        </Text>
      )}
      {props.children}
    </View>
  );
}

/** Stands in for an AI call: a short wait, then the sample answer appears. */
export function useThinking(
  ms = 900,
): [phase: "idle" | "thinking" | "done", run: () => void, reset: () => void] {
  const [phase, setPhase] = useState<"idle" | "thinking" | "done">("idle");
  return [
    phase,
    () => {
      setPhase("thinking");
      setTimeout(() => setPhase("done"), ms);
    },
    () => setPhase("idle"),
  ];
}

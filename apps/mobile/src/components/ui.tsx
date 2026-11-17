import { router, usePathname } from "expo-router";
import { useRef, useState, type ReactNode } from "react";
import {
  ActivityIndicator,
  Animated,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
  type TextInputProps,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Defs, RadialGradient, Rect, Stop } from "react-native-svg";
import { Icon, type IconName } from "@/components/icons";
import { noOutline, VoiceField } from "@/components/kit";
import { useLook } from "@/lib/look-context";
import { usePageArt } from "@/lib/page-art";
import { colors, font, radius, space } from "@/lib/theme";

/** Screens that are a destination of their own, so they show no back button. */
const roots = new Set([
  "/",
  "/today",
  "/coach",
  "/grow",
  "/us",
  "/match",
  "/welcome",
  "/onboarding",
]);

/** A soft glow of the member's colour at the top of a screen, so inner pages feel lit, not flat. */
export function Glow({ color, height = 300 }: { color?: string; height?: number }) {
  const look = useLook();
  const { width } = useWindowDimensions();
  const w = Math.min(width, 640);
  const c = color ?? look.accent;
  return (
    <Svg
      width={w}
      height={height}
      style={{ position: "absolute", top: 0, left: 0 }}
      pointerEvents="none"
      accessibilityElementsHidden
    >
      <Defs>
        <RadialGradient id="glowA" cx="85%" cy="0%" r="75%">
          <Stop offset="0" stopColor={c} stopOpacity={0.34} />
          <Stop offset="1" stopColor={c} stopOpacity={0} />
        </RadialGradient>
        <RadialGradient id="glowB" cx="0%" cy="15%" r="60%">
          <Stop offset="0" stopColor={look.accent2} stopOpacity={0.16} />
          <Stop offset="1" stopColor={look.accent2} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect x={0} y={0} width={w} height={height} fill="url(#glowA)" />
      <Rect x={0} y={0} width={w} height={height} fill="url(#glowB)" />
    </Svg>
  );
}

/** The round back button every inner page starts with. */
export function BackButton({ fallback = "/today" }: { fallback?: "/today" | "/coach" | "/us" }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Back"
      hitSlop={10}
      onPress={() => (router.canGoBack() ? router.back() : router.replace(fallback))}
      style={({ pressed }) => ({
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: "rgba(255,255,255,0.08)",
        alignItems: "center",
        justifyContent: "center",
        opacity: pressed ? 0.6 : 1,
      })}
    >
      <Icon name="back" size={20} color={colors.text} />
    </Pressable>
  );
}

export function Screen({
  children,
  scroll = true,
  back,
  glow,
}: {
  children: ReactNode;
  scroll?: boolean;
  /** Shown on every inner page unless turned off. */
  back?: boolean;
  glow?: string;
}) {
  const path = usePathname();
  const art = usePageArt();
  const showBack = back ?? !roots.has(path);
  const inner = (
    <>
      {showBack && <BackButton />}
      {children}
    </>
  );
  return (
    <SafeAreaView style={styles.screen} edges={["top", "left", "right"]}>
      <Glow color={glow ?? art.color} />
      {scroll ? (
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {inner}
        </ScrollView>
      ) : (
        <View style={styles.content}>{inner}</View>
      )}
    </SafeAreaView>
  );
}

export function Title({ children }: { children: ReactNode }) {
  return (
    <Text accessibilityRole="header" style={styles.title}>
      {children}
    </Text>
  );
}

export function Body(props: { children: ReactNode; muted?: boolean; selectable?: boolean }) {
  return (
    <Text selectable={props.selectable} style={[styles.body, props.muted && styles.muted]}>
      {props.children}
    </Text>
  );
}

export function ErrorText({ children }: { children: ReactNode }) {
  return (
    <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.error}>
      {children}
    </Text>
  );
}

/** Shrinks a little under the finger, so every tap feels answered. */
export function usePressScale(to = 0.97) {
  const scale = useRef(new Animated.Value(1)).current;
  const spring = (toValue: number) =>
    Animated.spring(scale, {
      toValue,
      useNativeDriver: Platform.OS !== "web",
      speed: 40,
      bounciness: 6,
    }).start();
  return { scale, onPressIn: () => spring(to), onPressOut: () => spring(1) };
}

export function Button(props: {
  label: string;
  onPress(): void;
  variant?: "primary" | "quiet";
  disabled?: boolean;
  busy?: boolean;
  icon?: IconName;
}) {
  const look = useLook();
  const press = usePressScale();
  const quiet = props.variant === "quiet";
  const disabled = props.disabled || props.busy;
  const off = !!props.disabled && !props.busy;
  const fg = off ? colors.textSecondary : quiet ? look.accent : look.onAccent;
  return (
    <Animated.View style={{ transform: [{ scale: press.scale }] }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={props.label}
        accessibilityState={{ disabled: !!disabled, busy: !!props.busy }}
        disabled={disabled}
        onPress={props.onPress}
        onPressIn={press.onPressIn}
        onPressOut={press.onPressOut}
        style={[
          styles.button,
          {
            backgroundColor: off ? colors.surfaceRaised : quiet ? `${look.accent}1F` : look.accent,
          },
        ]}
      >
        {props.busy ? (
          <ActivityIndicator color={quiet ? look.accent : look.onAccent} />
        ) : (
          <>
            {props.icon && <Icon name={props.icon} size={18} color={fg} />}
            <Text style={[styles.buttonText, { color: fg }]}>{props.label}</Text>
          </>
        )}
      </Pressable>
    </Animated.View>
  );
}

/** A text field. Longer answers get a microphone, so people can speak instead of type. */
export function Field(props: TextInputProps & { label: string; voice?: boolean }) {
  const { label, style, voice, ...input } = props;
  const look = useLook();
  const [focused, setFocused] = useState(false);
  if ((voice ?? !!props.multiline) && props.onChangeText && typeof props.value === "string")
    return (
      <VoiceField
        label={label}
        style={style}
        {...input}
        value={props.value}
        onChangeText={props.onChangeText}
      />
    );
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor="#6F7A8C"
        {...input}
        onFocus={(e) => {
          setFocused(true);
          props.onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          props.onBlur?.(e);
        }}
        style={[styles.input, noOutline, focused && { borderColor: look.accent }, style]}
      />
    </View>
  );
}

export function Card({ children, label }: { children: ReactNode; label?: string }) {
  return (
    <View style={styles.card} accessibilityLabel={label}>
      {children}
    </View>
  );
}

export function Heading({ children }: { children: ReactNode }) {
  return (
    <Text accessibilityRole="header" style={styles.heading}>
      {children}
    </Text>
  );
}

export function Small({ children }: { children: ReactNode }) {
  return <Text style={styles.small}>{children}</Text>;
}

/** A choice that can be selected, such as a mood or a stance. */
export function Choice(props: {
  label: string;
  detail?: string;
  selected: boolean;
  onPress(): void;
  kind?: "radio" | "checkbox";
}) {
  const look = useLook();
  const press = usePressScale(0.98);
  return (
    <Animated.View style={{ transform: [{ scale: press.scale }] }}>
      <Pressable
        accessibilityRole={props.kind ?? "radio"}
        accessibilityLabel={props.detail ? `${props.label}. ${props.detail}` : props.label}
        accessibilityState={
          props.kind === "checkbox" ? { checked: props.selected } : { selected: props.selected }
        }
        onPress={props.onPress}
        onPressIn={press.onPressIn}
        onPressOut={press.onPressOut}
        style={[
          styles.choice,
          props.selected && { borderColor: look.accent, backgroundColor: `${look.accent}1A` },
        ]}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
          <View
            style={[
              styles.choiceMark,
              props.kind === "checkbox" && { borderRadius: 8 },
              props.selected && { backgroundColor: look.accent, borderColor: look.accent },
            ]}
          >
            {props.selected && <Icon name="check" size={14} color={look.onAccent} stroke={3} />}
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={styles.choiceLabel}>{props.label}</Text>
            {props.detail ? <Text style={styles.small}>{props.detail}</Text> : null}
          </View>
        </View>
      </Pressable>
    </Animated.View>
  );
}

/** "Only you see this", shown on every private screen. */
export function PrivateBadge({ label, shared }: { label: string; shared?: boolean }) {
  return (
    <View style={styles.badge} accessibilityRole="text" accessibilityLabel={label}>
      <Icon name={shared ? "people" : "lock"} size={13} color={colors.textSecondary} />
      <Text style={styles.badgeText}>{label}</Text>
    </View>
  );
}

export const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.ground },
  content: { padding: space.xl, gap: space.lg, flexGrow: 1 },
  title: {
    fontFamily: font.heading,
    fontSize: 30,
    lineHeight: 36,
    letterSpacing: -0.6,
    color: colors.text,
  },
  body: { fontFamily: font.body, fontSize: 16, lineHeight: 24, color: colors.text },
  muted: { color: colors.textSecondary },
  error: { fontFamily: font.bodySemibold, fontSize: 15, color: colors.danger },
  button: {
    minHeight: 56,
    borderRadius: radius.pill,
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: space.xl,
  },
  buttonQuiet: { backgroundColor: "transparent" },
  buttonText: { fontFamily: font.bodySemibold, fontSize: 17, color: colors.onPrimary },
  disabled: { opacity: 0.5 },
  field: { gap: space.sm },
  label: { fontFamily: font.bodySemibold, fontSize: 14, color: "#C5CDDA" },
  input: {
    minHeight: 56,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    paddingHorizontal: space.lg,
    fontFamily: font.body,
    fontSize: 17,
    color: colors.text,
  },
  heading: { fontFamily: font.headingBold, fontSize: 20, lineHeight: 26, color: colors.text },
  small: { fontFamily: font.body, fontSize: 14, lineHeight: 20, color: colors.textSecondary },
  badge: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(255,255,255,0.07)",
    borderRadius: radius.pill,
    paddingHorizontal: space.md,
    paddingVertical: 6,
  },
  badgeText: { fontFamily: font.bodySemibold, fontSize: 13, color: colors.textSecondary },
  choiceMark: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
    borderColor: "#4A566B",
    alignItems: "center",
    justifyContent: "center",
  },
  choice: {
    minHeight: 60,
    borderWidth: 1.5,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    borderRadius: 20,
    padding: space.lg,
    justifyContent: "center",
    gap: 2,
  },
  choiceSelected: { borderColor: colors.primary },
  choiceLabel: { fontFamily: font.bodySemibold, fontSize: 16, color: colors.text },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 26,
    padding: space.xl,
    gap: space.md,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.05)",
  },
});

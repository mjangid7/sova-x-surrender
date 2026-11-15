import type { ReactNode } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { colors, font, radius, space } from "@/lib/theme";

export function Screen({ children, scroll = true }: { children: ReactNode; scroll?: boolean }) {
  return (
    <SafeAreaView style={styles.screen} edges={["top", "left", "right"]}>
      {scroll ? (
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      ) : (
        <View style={styles.content}>{children}</View>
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

export function Button(props: {
  label: string;
  onPress(): void;
  variant?: "primary" | "quiet";
  disabled?: boolean;
  busy?: boolean;
}) {
  const quiet = props.variant === "quiet";
  const disabled = props.disabled || props.busy;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={props.label}
      accessibilityState={{ disabled: !!disabled, busy: !!props.busy }}
      disabled={disabled}
      onPress={props.onPress}
      style={({ pressed }) => [
        styles.button,
        quiet && styles.buttonQuiet,
        pressed && !quiet && { backgroundColor: colors.primaryDark },
        disabled && styles.disabled,
      ]}
    >
      {props.busy ? (
        <ActivityIndicator color={quiet ? colors.primary : colors.surface} />
      ) : (
        <Text style={[styles.buttonText, quiet && { color: colors.primary }]}>{props.label}</Text>
      )}
    </Pressable>
  );
}

export function Field(props: TextInputProps & { label: string }) {
  const { label, style, ...input } = props;
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors.textSecondary}
        style={[styles.input, style]}
        {...input}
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
  return (
    <Pressable
      accessibilityRole={props.kind ?? "radio"}
      accessibilityLabel={props.detail ? `${props.label}. ${props.detail}` : props.label}
      accessibilityState={
        props.kind === "checkbox" ? { checked: props.selected } : { selected: props.selected }
      }
      onPress={props.onPress}
      style={[styles.choice, props.selected && styles.choiceSelected]}
    >
      <Text style={[styles.choiceLabel, props.selected && { color: colors.primary }]}>
        {props.kind === "checkbox" ? (props.selected ? "☑ " : "☐ ") : ""}
        {props.label}
      </Text>
      {props.detail ? <Text style={styles.small}>{props.detail}</Text> : null}
    </Pressable>
  );
}

/** "Only you see this", shown on every private screen. */
export function PrivateBadge({ label }: { label: string }) {
  return (
    <Text style={styles.badge} accessibilityRole="text">
      🔒 {label}
    </Text>
  );
}

export const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.ground },
  content: { padding: space.xl, gap: space.lg, flexGrow: 1 },
  title: { fontFamily: font.heading, fontSize: 28, lineHeight: 34, color: colors.text },
  body: { fontFamily: font.body, fontSize: 16, lineHeight: 24, color: colors.text },
  muted: { color: colors.textSecondary },
  error: { fontFamily: font.bodySemibold, fontSize: 15, color: colors.primary },
  button: {
    minHeight: 52,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
    borderWidth: 2,
    borderColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: space.xl,
  },
  buttonQuiet: { backgroundColor: "transparent" },
  buttonText: { fontFamily: font.bodySemibold, fontSize: 16, color: colors.surface },
  disabled: { opacity: 0.5 },
  field: { gap: space.xs },
  label: { fontFamily: font.bodySemibold, fontSize: 15, color: colors.text },
  input: {
    minHeight: 52,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.textSecondary,
    backgroundColor: colors.surface,
    paddingHorizontal: space.lg,
    fontFamily: font.body,
    fontSize: 18,
    color: colors.text,
  },
  heading: { fontFamily: font.headingBold, fontSize: 20, lineHeight: 26, color: colors.text },
  small: { fontFamily: font.body, fontSize: 14, lineHeight: 20, color: colors.textSecondary },
  badge: {
    alignSelf: "flex-start",
    fontFamily: font.bodySemibold,
    fontSize: 13,
    color: colors.textSecondary,
    backgroundColor: colors.surface,
    borderRadius: radius.pill,
    paddingHorizontal: space.md,
    paddingVertical: space.xs,
    overflow: "hidden",
  },
  choice: {
    minHeight: 52,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: colors.surface,
    backgroundColor: colors.surface,
    padding: space.lg,
    justifyContent: "center",
    gap: 2,
  },
  choiceSelected: { borderColor: colors.primary },
  choiceLabel: { fontFamily: font.bodySemibold, fontSize: 16, color: colors.text },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: space.xl,
    gap: space.sm,
  },
});

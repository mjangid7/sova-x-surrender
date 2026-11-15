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

export function Body({ children, muted }: { children: ReactNode; muted?: boolean }) {
  return <Text style={[styles.body, muted && styles.muted]}>{children}</Text>;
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
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: space.xl,
    gap: space.sm,
  },
});

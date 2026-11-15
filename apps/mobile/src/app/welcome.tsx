import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Body, Button, Screen, Title } from "@/components/ui";
import { useI18n } from "@/lib/i18n";
import { colors, font, radius, space } from "@/lib/theme";
import { config } from "@/lib/config";
import { locales, messages } from "@surrender/shared";

/** The Welcome mockup (design/mockups/Main.dc.html). */
export default function Welcome() {
  const { m, locale, setLocale } = useI18n();
  return (
    <Screen>
      <View
        style={styles.lang}
        accessibilityRole="radiogroup"
        accessibilityLabel={m.common.language}
      >
        {locales.map((l) => (
          <Pressable
            key={l}
            accessibilityRole="radio"
            accessibilityState={{ checked: l === locale }}
            onPress={() => setLocale(l)}
            style={[styles.chip, l === locale && styles.chipOn]}
          >
            <Text style={[styles.chipText, l === locale && { color: colors.surface }]}>
              {messages[l].languageName}
            </Text>
          </Pressable>
        ))}
      </View>
      <Text style={styles.wordmark}>{m.brand}</Text>
      <Title>{m.app.welcomeTitle}</Title>
      <Body muted>{m.landing.lede}</Body>
      <View style={{ gap: space.sm }}>
        {[m.landing.pointPrivate, m.landing.pointAgreements, m.landing.pointMediator].map((p) => (
          <View key={p} style={styles.point}>
            <Body>{p}</Body>
          </View>
        ))}
      </View>
      <View style={{ flex: 1 }} />
      <Button label={m.app.getStarted} onPress={() => router.push("/login/phone")} />
      <Button
        label={m.app.haveAccount}
        variant="quiet"
        onPress={() => router.push("/login/phone")}
      />
      {config.previewEnabled && (
        <Button
          label="Try it without an account"
          variant="quiet"
          onPress={() => router.push("/try")}
        />
      )}
      <Body muted>{m.landing.footnote}</Body>
    </Screen>
  );
}

const styles = StyleSheet.create({
  lang: { flexDirection: "row", justifyContent: "flex-end", gap: space.sm },
  chip: {
    borderWidth: 1,
    borderColor: colors.textSecondary,
    borderRadius: radius.pill,
    paddingHorizontal: space.md,
    paddingVertical: space.xs,
    minHeight: 36,
    justifyContent: "center",
  },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontFamily: font.bodyMedium, fontSize: 14, color: colors.text },
  wordmark: { fontFamily: font.heading, fontSize: 18, color: colors.primary },
  point: { backgroundColor: colors.surface, borderRadius: radius.md, padding: space.lg },
});

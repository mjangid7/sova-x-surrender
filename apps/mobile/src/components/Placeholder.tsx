import { Link } from "expo-router";
import { View } from "react-native";
import { Body, Screen, Title, styles } from "@/components/ui";
import { useI18n } from "@/lib/i18n";
import { colors } from "@/lib/theme";

/** A tab that is part of the shell but whose feature arrives in a later milestone. */
export function Placeholder({ title }: { title: string }) {
  const { m } = useI18n();
  return (
    <Screen>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
        <Title>{title}</Title>
        <Link
          href="/settings"
          accessibilityRole="link"
          style={{ color: colors.primary, fontSize: 16 }}
        >
          {m.app.settings}
        </Link>
      </View>
      <View style={styles.card}>
        <Body muted>{m.app.comingSoon}</Body>
      </View>
    </Screen>
  );
}

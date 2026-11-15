import { router } from "expo-router";
import { View } from "react-native";
import { displayIndianMobile, format, locales, messages } from "@surrender/shared";
import { Body, Button, Screen, Title, styles } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";

export default function Settings() {
  const { m, locale, setLocale } = useI18n();
  const { session, service } = useAuth();
  return (
    <Screen>
      <Title>{m.app.settings}</Title>
      {session && (
        <View style={styles.card}>
          <Body>{format(m.app.signedInAs, { phone: displayIndianMobile(session.phone) })}</Body>
        </View>
      )}
      <Body>{m.common.language}</Body>
      {locales.map((l) => (
        <Button
          key={l}
          label={messages[l].languageName}
          variant={l === locale ? "primary" : "quiet"}
          onPress={() => setLocale(l)}
        />
      ))}
      <View style={{ flex: 1 }} />
      <Button
        label={m.app.signOut}
        variant="quiet"
        onPress={() => {
          void service.signOut().then(() => router.replace("/welcome"));
        }}
      />
    </Screen>
  );
}

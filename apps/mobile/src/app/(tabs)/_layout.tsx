import { Redirect, Tabs } from "expo-router";
import { Text } from "react-native";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { colors, font } from "@/lib/theme";

const icons: Record<string, string> = { today: "☀", coach: "✦", learn: "❖", us: "♡" };

/** The signed-in app. Anyone without a session goes back to the welcome screen. */
export default function TabsLayout() {
  const { session } = useAuth();
  const { m } = useI18n();
  if (session === null) return <Redirect href="/welcome" />;
  return (
    <Tabs
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.ground },
        tabBarLabelStyle: { fontFamily: font.bodySemibold, fontSize: 12 },
        tabBarIcon: ({ color }) => (
          <Text importantForAccessibility="no" style={{ color, fontSize: 18 }}>
            {icons[route.name] ?? "•"}
          </Text>
        ),
      })}
    >
      <Tabs.Screen name="today" options={{ title: m.app.tabs.today }} />
      <Tabs.Screen name="coach" options={{ title: m.app.tabs.coach }} />
      <Tabs.Screen name="learn" options={{ title: m.app.tabs.learn }} />
      <Tabs.Screen name="us" options={{ title: m.app.tabs.us }} />
    </Tabs>
  );
}

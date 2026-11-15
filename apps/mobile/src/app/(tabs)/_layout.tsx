import { Redirect, Tabs } from "expo-router";
import { Platform, Text } from "react-native";
import { useAuth } from "@/lib/auth";
import { config } from "@/lib/config";
import { useI18n } from "@/lib/i18n";
import { useProfile } from "@/lib/queries";
import { colors, font } from "@/lib/theme";

const icons: Record<string, string> = { today: "☀", coach: "✦", learn: "❖", us: "♡", match: "◇" };

/** The signed-in app. Anyone without a session goes back to the welcome screen, and a new member to onboarding. */
export default function TabsLayout() {
  const { session } = useAuth();
  const { m } = useI18n();
  const profile = useProfile();
  if (session === null) return <Redirect href="/welcome" />;
  // A new member finishes onboarding first.
  if (profile.isSuccess && profile.data === null) return <Redirect href="/onboarding" />;
  return (
    <Tabs
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.ground,
          // The browser has no safe area below the tab bar, so give the labels room.
          ...(Platform.OS === "web" ? { height: 64, paddingBottom: 8, paddingTop: 6 } : {}),
        },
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
      {/* Match is Release 3, hidden unless switched on for this build. */}
      <Tabs.Screen
        name="match"
        options={{ title: m.match.title, ...(config.matchEnabled ? {} : { href: null }) }}
      />
    </Tabs>
  );
}

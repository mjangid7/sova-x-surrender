import { Redirect, Tabs } from "expo-router";
import { Platform } from "react-native";
import { Icon, type IconName } from "@/components/icons";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { useProfile } from "@/lib/queries";
import { useLifeStage, useMatchVisible, useUsVisible } from "@/lib/stage";
import { colors, font } from "@/lib/theme";

const icons: Record<string, IconName> = {
  today: "sun",
  coach: "book",
  grow: "sprout",
  us: "people",
  match: "heart",
};

/** The signed-in app. Anyone without a session goes back to the welcome screen, and a new member to onboarding. */
export default function TabsLayout() {
  const { session } = useAuth();
  const { m } = useI18n();
  const profile = useProfile();
  const { look } = useLifeStage();
  const matchVisible = useMatchVisible();
  const usVisible = useUsVisible();
  if (session === null) return <Redirect href="/welcome" />;
  // A new member finishes onboarding first.
  if (profile.isSuccess && profile.data === null) return <Redirect href="/onboarding" />;
  return (
    <Tabs
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: look.accent,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarStyle: {
          backgroundColor: "#141A24",
          borderTopColor: colors.line,
          // The browser has no safe area below the tab bar, so give the labels room.
          ...(Platform.OS === "web" ? { height: 64, paddingBottom: 8, paddingTop: 6 } : {}),
        },
        tabBarLabelStyle: { fontFamily: font.bodySemibold, fontSize: 12 },
        tabBarIcon: ({ color }) => (
          <Icon name={icons[route.name] ?? "sparkle"} color={String(color)} />
        ),
      })}
    >
      <Tabs.Screen name="today" options={{ title: m.app.tabs.today }} />
      <Tabs.Screen name="coach" options={{ title: m.app.tabs.coach }} />
      <Tabs.Screen name="grow" options={{ title: m.app.tabs.grow }} />
      {/* Us is Phase 2: hidden until the server's us_enabled flag opens it. */}
      <Tabs.Screen
        name="us"
        options={{ title: m.app.tabs.us, ...(usVisible ? {} : { href: null }) }}
      />
      {/* Match is Release 3: hidden unless switched on, and never shown to the engaged or married. */}
      <Tabs.Screen
        name="match"
        options={{ title: m.match.title, ...(matchVisible ? {} : { href: null }) }}
      />
    </Tabs>
  );
}

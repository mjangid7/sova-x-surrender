import { Fraunces_500Medium } from "@expo-google-fonts/fraunces";
import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold } from "@expo-google-fonts/inter";
import {
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
} from "@expo-google-fonts/plus-jakarta-sans";
import { focusManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import { CelebrateProvider } from "@/components/celebrate";
import { LookProvider } from "@/lib/look-context";
import { StatusBar } from "expo-status-bar";
import { AppState, Platform, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AuthProvider } from "@/lib/auth";
import { I18nProvider } from "@/lib/i18n";
import { LockProvider } from "@/lib/lock";
import { config } from "@/lib/config";
import { colors } from "@/lib/theme";
import { PreviewProvider } from "@/preview/store";
import { AgentSync } from "@/components/agent-sync";
import { PushSetup } from "@/components/push-setup";
import { startContent } from "@/lib/content";
import { initTelemetry, withCrashReporting } from "@/lib/telemetry";

initTelemetry();
// Downloaded stories and lessons, applied before the first screens read them.
void startContent();

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, retry: 2 } },
});

// Coming back to the app refetches what may have changed meanwhile, such as the partner's
// turn, since live updates pause while the phone is in the background. Browsers already
// tell React Query when the tab comes back.
if (Platform.OS !== "web")
  AppState.addEventListener("change", (state) => focusManager.setFocused(state === "active"));

// In a browser on a computer, the app keeps a phone-like column instead of stretching.
const webFrame =
  Platform.OS === "web"
    ? ({ flex: 1, width: "100%", maxWidth: 640, alignSelf: "center" } as const)
    : ({ flex: 1 } as const);

function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
    Fraunces_500Medium,
  });
  // If fonts fail to load, carry on with system fonts rather than block the app.
  if (!fontsLoaded && !fontError) return null;

  const content = (
    <LookProvider>
      <AgentSync />
      <PushSetup />
      <StatusBar style="light" />
      <View style={{ flex: 1, backgroundColor: colors.ground }}>
        <View style={webFrame}>
          <CelebrateProvider>
            <Stack
              screenOptions={{
                headerShown: false,
                contentStyle: { backgroundColor: colors.ground },
                animation: "slide_from_right",
              }}
            />
          </CelebrateProvider>
        </View>
      </View>
    </LookProvider>
  );

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <I18nProvider>
          <AuthProvider>
            <LockProvider>
              {/* Preview (sample data) never mounts in staging/production builds:
                  config.previewEnabled is always false there. See docs/kill-list-audit.md. */}
              {config.previewEnabled ? <PreviewProvider>{content}</PreviewProvider> : content}
            </LockProvider>
          </AuthProvider>
        </I18nProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}

export default withCrashReporting(RootLayout);

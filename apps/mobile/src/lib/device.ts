import * as Device from "expo-device";
import * as LocalAuthentication from "expo-local-authentication";
import * as Notifications from "expo-notifications";
import Constants from "expo-constants";
import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { Platform } from "react-native";

/** Saves the export as a JSON file the member can keep: a download on web, the share sheet on phones. */
export async function saveExport(data: unknown): Promise<void> {
  const text = JSON.stringify(data, null, 2);
  const name = `surrender-data-${new Date().toISOString().slice(0, 10)}.json`;
  if (Platform.OS === "web") {
    const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = name;
    link.click();
    URL.revokeObjectURL(url);
    return;
  }
  const file = new File(Paths.cache, name);
  file.write(text);
  if (await Sharing.isAvailableAsync())
    await Sharing.shareAsync(file.uri, { mimeType: "application/json" });
}

/** Whether this phone can lock the app with fingerprint, face or PIN. */
export async function canLock(): Promise<boolean> {
  if (Platform.OS === "web") return false;
  return (
    (await LocalAuthentication.hasHardwareAsync()) && (await LocalAuthentication.isEnrolledAsync())
  );
}

export async function unlock(prompt: string): Promise<boolean> {
  const result = await LocalAuthentication.authenticateAsync({ promptMessage: prompt });
  return result.success;
}

/**
 * Asks for notification permission and returns this device's Expo push token, or null
 * on web, a simulator, a refusal, or a build without an EAS project id.
 */
export async function pushToken(): Promise<{ token: string; platform: "android" | "ios" } | null> {
  if (Platform.OS === "web" || !Device.isDevice) return null;
  const projectId = Constants.expoConfig?.extra?.eas?.projectId as string | undefined;
  if (!projectId) return null;
  if (Platform.OS === "android")
    await Notifications.setNotificationChannelAsync("reminders", {
      name: "Reminders",
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  const { status } = await Notifications.requestPermissionsAsync();
  if (status !== "granted") return null;
  const { data } = await Notifications.getExpoPushTokenAsync({ projectId });
  return { token: data, platform: Platform.OS === "ios" ? "ios" : "android" };
}

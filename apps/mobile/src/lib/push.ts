import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import Constants from "expo-constants";
import { Platform } from "react-native";
import type { MeApi } from "./api/types";
import { storage } from "./storage";

/** The Expo push token this phone last registered, so signing out can remove it. */
export const PUSH_TOKEN_KEY = "surrender.push-token";

/** Why a phone has no push token. */
export type NoPush = "unsupported" | "denied";

/**
 * Registers this phone for notifications: reminders, and the partner's "your turn",
 * "agreement waiting" and review-date nudges. With `ask`, the phone asks for permission
 * if it hasn't yet; without it, it registers only if permission was already given, so it
 * can run quietly at every launch.
 */
export async function registerDevice(
  api: Pick<MeApi, "registerPushToken">,
  { ask }: { ask: boolean },
): Promise<{ ok: true } | { ok: false; reason: NoPush }> {
  if (Platform.OS === "web" || !Device.isDevice) return { ok: false, reason: "unsupported" };
  const projectId = Constants.expoConfig?.extra?.eas?.projectId as string | undefined;
  if (!projectId) return { ok: false, reason: "unsupported" };
  try {
    const current = await Notifications.getPermissionsAsync();
    let status = current.status;
    if (status !== "granted" && ask && current.canAskAgain)
      status = (await Notifications.requestPermissionsAsync()).status;
    if (status !== "granted") return { ok: false, reason: "denied" };
    if (Platform.OS === "android")
      await Notifications.setNotificationChannelAsync("reminders", {
        name: "Reminders",
        importance: Notifications.AndroidImportance.DEFAULT,
      });
    const { data } = await Notifications.getExpoPushTokenAsync({ projectId });
    await api.registerPushToken(data, Platform.OS === "ios" ? "ios" : "android");
    await storage.setItem(PUSH_TOKEN_KEY, data);
    return { ok: true };
  } catch {
    return { ok: false, reason: "unsupported" };
  }
}

/** Stops notifications to this phone for the member who is signing out. */
export async function unregisterDevice(api: Pick<MeApi, "unregisterPushToken"> | null) {
  const token = await storage.getItem(PUSH_TOKEN_KEY).catch(() => null);
  if (!token) return;
  if (api) await api.unregisterPushToken(token).catch(() => undefined);
  await storage.removeItem(PUSH_TOKEN_KEY).catch(() => undefined);
}

/**
 * The in-app path a notification opens, from its data. Only paths inside the app are
 * followed, so a notification can never open a web page.
 */
export function notificationPath(data: unknown): string | null {
  const url = (data as { url?: unknown } | null | undefined)?.url;
  if (typeof url !== "string") return null;
  return /^\/[A-Za-z0-9/_-]*$/.test(url) && !url.startsWith("//") ? url : null;
}

import * as Notifications from "expo-notifications";
import { router } from "expo-router";
import { useEffect } from "react";
import { Platform } from "react-native";
import { useApi } from "@/lib/api";
import { notificationPath, registerDevice } from "@/lib/push";

/**
 * Keeps this phone registered for notifications while a member is signed in, and opens
 * the right screen when one is tapped. It never asks for permission itself: the screens
 * where a partner will want to hear back (inviting, joining, opening a topic, setting a
 * reminder) ask at that moment.
 */
export function PushSetup() {
  return Platform.OS === "web" ? null : <NativePushSetup />;
}

function NativePushSetup() {
  const api = useApi();
  const response = Notifications.useLastNotificationResponse();

  useEffect(() => {
    if (api) void registerDevice(api, { ask: false });
  }, [api]);

  useEffect(() => {
    if (!response || !api) return;
    if (response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
    const path = notificationPath(response.notification.request.content.data);
    void Notifications.clearLastNotificationResponseAsync().catch(() => undefined);
    if (!path) return;
    // On a cold start the app's own first redirect runs first; open the screen after it.
    const timer = setTimeout(() => router.push(path as never), 500);
    return () => clearTimeout(timer);
  }, [response, api]);

  return null;
}

/**
 * Asks for notification permission at a moment the member will want to hear back, such
 * as after inviting their partner, and registers the phone. Never throws.
 */
export function useAskForNotifications() {
  const api = useApi();
  return () => (api ? registerDevice(api, { ask: true }) : Promise.resolve(null));
}

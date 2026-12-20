import { Alert, Platform, Share } from "react-native";

/**
 * Shares a message: the share sheet on phones; on the web, the browser's share sheet
 * where there is one, otherwise the clipboard. Returns "copied" when it went to the
 * clipboard, so the screen can say so.
 */
export async function shareText(text: string): Promise<"shared" | "copied" | "failed"> {
  if (Platform.OS !== "web") {
    await Share.share({ message: text });
    return "shared";
  }
  const nav = globalThis.navigator as Navigator | undefined;
  try {
    if (nav?.share) {
      await nav.share({ text });
      return "shared";
    }
  } catch (error) {
    // The person closed the share sheet.
    if (error instanceof Error && error.name === "AbortError") return "shared";
  }
  try {
    await nav?.clipboard?.writeText(text);
    return nav?.clipboard ? "copied" : "failed";
  } catch {
    return "failed";
  }
}

/** Asks before something that can't be undone. On the web, Alert does nothing, so the browser asks. */
export function confirmAction(
  title: string,
  message: string,
  labels: { cancel: string; confirm: string },
  onConfirm: () => void,
) {
  if (Platform.OS === "web") {
    if (globalThis.confirm?.(`${title}\n\n${message}`)) onConfirm();
    return;
  }
  Alert.alert(title, message, [
    { text: labels.cancel, style: "cancel" },
    { text: labels.confirm, style: "destructive", onPress: onConfirm },
  ]);
}

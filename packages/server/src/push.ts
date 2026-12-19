export interface PushMessage {
  to: string;
  title: string;
  body: string;
  /** The in-app path a tap opens, such as /us/topic/<id>. Never message content. */
  data?: { url: string };
}

export type SendPush = (messages: PushMessage[]) => Promise<void>;

/** The Expo push service, which delivers over FCM and APNs. */
export function expoPush(accessToken?: string): SendPush {
  return async (messages) => {
    for (let i = 0; i < messages.length; i += 100) {
      const response = await fetch("https://exp.host/--/api/v2/push/send", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          accept: "application/json",
          ...(accessToken ? { authorization: `Bearer ${accessToken}` } : {}),
        },
        body: JSON.stringify(messages.slice(i, i + 100).map((m) => ({ ...m, sound: "default" }))),
      });
      if (!response.ok) throw new Error(`expo_push_${response.status}`);
    }
  };
}

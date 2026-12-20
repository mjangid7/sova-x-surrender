import type { ChatLine, MeApi, ThreadData } from "./api/types";

/**
 * After a coach message failed, whether the server saved it anyway: a connection can drop
 * after the reply was saved, and sending the message again would then save it twice.
 * The saved exchange is the newest two lines: this message, then the coach's reply, in a
 * thread that has more lines than before the send.
 */
export function savedExchange(
  thread: ThreadData | null,
  message: string,
  linesBefore: number,
): ChatLine[] | null {
  if (!thread || thread.messages.length < linesBefore + 2) return null;
  const [mine, reply] = thread.messages.slice(-2);
  if (mine?.role !== "member" || reply?.role !== "coach") return null;
  return mine.text.trim() === message.trim() ? thread.messages : null;
}

/** Looks for the exchange in the thread the message went to, or a thread it started. */
export async function recoverExchange(
  api: Pick<MeApi, "getThread" | "getThreads">,
  input: { threadId: string | null; message: string; linesBefore: number; sentAt: number },
): Promise<{ threadId: string; messages: ChatLine[] } | null> {
  try {
    let id = input.threadId;
    if (!id) {
      // A first message starts a thread: only one that changed since the send counts.
      const latest = (await api.getThreads())[0];
      if (!latest || Date.parse(latest.lastMessageAt) < input.sentAt - 60_000) return null;
      id = latest.id;
    }
    const messages = savedExchange(
      await api.getThread(id),
      input.message,
      input.threadId ? input.linesBefore : 0,
    );
    return messages ? { threadId: id, messages } : null;
  } catch {
    return null;
  }
}

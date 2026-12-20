import { config } from "./config";
import { supabase } from "./auth";

/**
 * The coach agent through the backend (`/me/agent/:task`), for signed-in builds with
 * Supabase. The server adds the member's profile from the database, applies the daily
 * limit and the shared cache, and holds the agent's secret, so the app sends only what is
 * new: the message and history for a reply, the needs, and a topic for a story.
 *
 * Returns null when there is no backend, on any failure, or when the server says to use
 * the on-device rules (`{ fallback: true }`), exactly like the development client.
 */
export type AgentTask = "reply" | "questions" | "story";

export function agentViaServerAvailable(): boolean {
  return !!(supabase && config.supabase);
}

export async function agentViaServer<T>(
  task: AgentTask,
  body: {
    needs?: string[];
    message?: string;
    history?: { role: "user" | "assistant"; content: string }[];
    topic?: string;
  },
  ms = task === "story" ? 45_000 : 20_000,
): Promise<T | null> {
  if (!supabase || !config.supabase) return null;
  const { data } = await supabase.auth.getSession();
  if (!data.session) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    const res = await fetch(`${config.supabase.url}/functions/v1/me/agent/${task}`, {
      method: "POST",
      headers: {
        authorization: `Bearer ${data.session.access_token}`,
        "content-type": "application/json",
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const result = (await res.json()) as T & { fallback?: boolean };
    return result.fallback ? null : result;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

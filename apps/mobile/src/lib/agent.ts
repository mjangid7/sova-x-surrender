import Constants from "expo-constants";
import { Platform } from "react-native";
import type { Situation, Stage, Story, Topic } from "@surrender/shared/engine";
import { config } from "./config";
import { agentViaServer, agentViaServerAvailable } from "./agent-remote";

/**
 * The client for the coach agent (packages/ai/src/harness/server.ts).
 *
 * - Signed-in builds with Supabase go through the backend (`/me/agent/:task`, see
 *   agent-remote.ts): it adds the profile from the database, the limits, the shared cache
 *   and the agent's secret, so the app sends only the message, history, needs and topic.
 * - Development (no Supabase) calls the agent directly on the same computer as the Expo
 *   server, port 8787, so Expo Go on a phone reaches it over the local network.
 *   EXPO_PUBLIC_AGENT_URL overrides the address.
 *
 * Every call has a timeout and returns null on any failure, and callers fall back to the
 * on-device rules.
 */
export function agentBase(): string | null {
  // Direct client-to-agent calls are development-only, even if the URL was baked into a
  // store build: staging/production always go through the backend (agent-remote.ts).
  if (!config.devLoginAllowed) return null;
  const fromEnv = process.env.EXPO_PUBLIC_AGENT_URL;
  if (fromEnv) return fromEnv.replace(/\/$/, "");
  if (!__DEV__) return null;
  if (Platform.OS === "web") {
    const host = (globalThis as { location?: { hostname?: string } }).location?.hostname;
    return host ? `http://${host}:8787` : null;
  }
  const host = Constants.expoConfig?.hostUri?.split(":")[0];
  return host ? `http://${host}:8787` : null;
}

export interface AgentMember {
  gender: "man" | "woman" | null;
  age: number;
  stage: Stage;
  situation: Situation;
  kids: boolean;
  needs: string[];
}

export interface AgentPick {
  id: string;
  kind: "question" | "story" | "guide" | "lesson" | "need" | "source";
  title: string;
}

export interface AgentReply {
  reply: string;
  picks: AgentPick[];
  followUp: string | null;
  source: "model" | "rules" | "safety";
}

async function post<T>(path: string, body: unknown, ms = 15_000): Promise<T | null> {
  const base = agentBase();
  if (!base) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    const res = await fetch(`${base}${path}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export const agent = {
  reply: (
    member: AgentMember,
    message: string,
    history: { role: "user" | "assistant"; content: string }[],
  ) =>
    agentViaServerAvailable()
      ? agentViaServer<AgentReply>("reply", { message, history, needs: member.needs })
      : post<AgentReply>("/coach/reply", { member, memberKey: "device", message, history }),
  questions: (member: AgentMember) =>
    agentViaServerAvailable()
      ? agentViaServer<{ questions: string[]; source: string }>("questions", {
          needs: member.needs,
        })
      : post<{ questions: string[]; source: string }>("/coach/questions", {
          member,
          memberKey: "device",
        }),
  story: (member: AgentMember, topic?: Topic) =>
    agentViaServerAvailable()
      ? agentViaServer<{ story: Story; source: "model" | "library" | "cache" }>("story", {
          needs: member.needs,
          ...(topic ? { topic } : {}),
        })
      : post<{ story: Story; source: "model" | "library" | "cache" }>(
          "/coach/story",
          { member, memberKey: "device", ...(topic ? { topic } : {}) },
          40_000,
        ),
};

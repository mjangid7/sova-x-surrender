/**
 * How the development API reaches the coach agent without importing React Native: the app
 * registers a replier at start-up (components/agent-sync.tsx), and the local API calls it.
 * With no replier, or when the agent is unreachable, the local API keeps its scripted reply.
 */
export interface Turn {
  role: "user" | "assistant";
  content: string;
}

type Replier = (message: string, history: Turn[]) => Promise<string | null>;

let replier: Replier | null = null;

export function setCoachReplier(next: Replier | null) {
  replier = next;
}

export async function agentReply(message: string, history: Turn[]): Promise<string | null> {
  if (!replier) return null;
  try {
    return await replier(message, history);
  } catch {
    return null;
  }
}

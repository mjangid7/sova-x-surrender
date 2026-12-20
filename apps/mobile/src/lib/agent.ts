import type { Situation, Stage, Story, Topic } from "@surrender/shared/engine";
import { agentViaServer, agentViaServerAvailable } from "./agent-remote";

/**
 * The client for the coach agent. Backend only (kill-list PR E): signed-in builds call
 * `/me/agent/:task` (see agent-remote.ts), where the harness runs in-process behind the
 * AI gateway. The standalone agent server and direct client-to-agent calls are deleted;
 * without a backend every call returns null and callers use the on-device rules.
 */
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

export const agent = {
  reply: (
    member: AgentMember,
    message: string,
    history: { role: "user" | "assistant"; content: string }[],
  ) =>
    agentViaServerAvailable()
      ? agentViaServer<AgentReply>("reply", { message, history, needs: member.needs })
      : Promise.resolve(null),
  questions: (member: AgentMember) =>
    agentViaServerAvailable()
      ? agentViaServer<{ questions: string[]; source: string }>("questions", {
          needs: member.needs,
        })
      : Promise.resolve(null),
  story: (member: AgentMember, topic?: Topic) =>
    agentViaServerAvailable()
      ? agentViaServer<{ story: Story; source: "model" | "library" | "cache" }>("story", {
          needs: member.needs,
          ...(topic ? { topic } : {}),
        })
      : Promise.resolve(null),
};

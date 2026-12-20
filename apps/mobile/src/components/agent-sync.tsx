import { useEffect, useMemo } from "react";
import { setCoachReplier } from "@/learn/coach-bridge";
import { registerStories } from "@/learn/stories";
import { useInsight } from "@/learn/use-insight";
import { agent, type AgentMember } from "@/lib/agent";
import { useLifeStage } from "@/lib/stage";
import { usePreview } from "@/preview/store";

/** Who the member is, for the coach agent: profile and what they're going through. */
export function useAgentMember(): AgentMember {
  const { gender, age, stage, situation, kids } = useLifeStage();
  const { on, reading } = useInsight();
  const needs = on ? reading.needs.slice(0, 3).map((n) => n.id) : [];
  const key = needs.join(",");
  return useMemo(
    () => ({ gender, age, stage, situation, kids, needs: key ? key.split(",") : [] }),
    [gender, age, stage, situation, kids, key],
  );
}

/**
 * Connects the app to the coach agent: the development API's chat replies go through it,
 * and stories it wrote earlier can be opened again. Renders nothing.
 */
export function AgentSync() {
  const member = useAgentMember();
  const { state } = usePreview();

  useEffect(() => {
    setCoachReplier(async (message, history) => {
      const r = await agent.reply(member, message, history);
      if (!r) return null;
      const picks = r.picks.filter((p) => p.kind !== "need" && p.kind !== "source");
      return picks.length
        ? `${r.reply}\n\nYou might find this helpful: ${picks.map((p) => `“${p.title}”`).join(", ")}.`
        : r.reply;
    });
    return () => setCoachReplier(null);
  }, [member]);

  useEffect(() => registerStories(state.aiStories), [state.aiStories]);
  return null;
}

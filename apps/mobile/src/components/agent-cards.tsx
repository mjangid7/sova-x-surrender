import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { hash, type Story, type Topic } from "@surrender/shared/engine";
import { useAgentMember } from "@/components/agent-sync";
import { useCelebrate } from "@/components/celebrate";
import { Icon } from "@/components/icons";
import { FollowUp } from "@/components/insight-card";
import { Kicker } from "@/components/kit";
import { registerStories } from "@/learn/stories";
import { agent } from "@/lib/agent";
import { useLook } from "@/lib/look-context";
import { colors, font, space } from "@/lib/theme";
import { usePreview } from "@/preview/store";

/**
 * Questions written for the member. The coach agent writes them from their profile and
 * what they're going through; when it isn't reachable, the on-device ones are shown.
 */
export function QuestionsForYou({ fallback }: { fallback: { id: string; text: string }[] }) {
  const look = useLook();
  const member = useAgentMember();
  const { data } = useQuery({
    queryKey: ["agent-questions", member],
    queryFn: () => agent.questions(member),
    staleTime: 60 * 60 * 1000,
    retry: false,
  });
  const list = data?.questions.length
    ? data.questions.map((text) => ({ id: `ai-q-${hash(text).toString(36)}`, text }))
    : fallback;
  if (!list.length) return null;
  return (
    <>
      <Kicker color={look.accent2}>Questions written for you</Kicker>
      {list.map((f) => (
        <FollowUp key={f.id} id={f.id} text={f.text} />
      ))}
    </>
  );
}

/**
 * "A story written for you": the coach agent writes a short illustrated story for this
 * member, checked against the content schema, and keeps it to read again. When the agent
 * isn't reachable, the best story from the library opens instead.
 */
export function StoryForYou({ topic, fallback }: { topic?: Topic | undefined; fallback?: Story }) {
  const look = useLook();
  const member = useAgentMember();
  const { update } = usePreview();
  const { toast } = useCelebrate();
  const [busy, setBusy] = useState(false);

  async function open() {
    if (busy) return;
    setBusy(true);
    const r = await agent.story(member, topic);
    setBusy(false);
    if (r) {
      registerStories([r.story]);
      if (r.source === "model")
        update((s) => ({
          ...s,
          aiStories: [r.story, ...s.aiStories.filter((x) => x.id !== r.story.id)].slice(0, 20),
        }));
      return router.push({ pathname: "/story/[id]", params: { id: r.story.id } });
    }
    if (fallback) return router.push({ pathname: "/story/[id]", params: { id: fallback.id } });
    toast("Your coach is offline right now. Try again soon.");
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="A story written for you"
      onPress={() => void open()}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: space.md,
        backgroundColor: colors.surface,
        borderRadius: 22,
        padding: space.lg,
        borderWidth: 1,
        borderColor: `${look.accent}55`,
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <View
        style={{
          width: 44,
          height: 44,
          borderRadius: 14,
          backgroundColor: `${look.accent}26`,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {busy ? (
          <ActivityIndicator color={look.accent} />
        ) : (
          <Icon name="sparkle" size={20} color={look.accent} />
        )}
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ fontFamily: font.headingBold, fontSize: 16, color: colors.text }}>
          A story written for you
        </Text>
        <Text style={{ fontFamily: font.body, fontSize: 13, color: colors.textSecondary }}>
          {busy ? "Your coach is writing it…" : "A short story for where you are this week"}
        </Text>
      </View>
      <Icon name="chevron" size={16} color={colors.textSecondary} />
    </Pressable>
  );
}

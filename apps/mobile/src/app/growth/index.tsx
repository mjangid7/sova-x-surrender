import { useState } from "react";
import { Text, View } from "react-native";
import { LessonRow } from "@/components/growth-card";
import { Kicker, Ring, Segmented } from "@/components/kit";
import { PageHero } from "@/components/page";
import { Screen } from "@/components/ui";
import { lessonsFor } from "@/learn/personal";
import { useLifeStage } from "@/lib/stage";
import { colors, font, space } from "@/lib/theme";
import { usePreview } from "@/preview/store";

/**
 * Growth lessons. The screen looks the same for everyone; which lessons appear is decided
 * by the selection rules in learn/personal.ts (gender, age, situation, children).
 */
export default function Growth() {
  const { me, look } = useLifeStage();
  const { state } = usePreview();
  const [tab, setTab] = useState<"mine" | "explore">("mine");
  const picked = lessonsFor(me);
  const yours = [...picked.mine, ...picked.everyone];
  const explore = [...yours, ...picked.other];
  const list = tab === "mine" ? yours : explore;
  const tried = yours.filter((l) => state.growthTried.includes(l.id)).length;

  return (
    <Screen>
      <PageHero
        kicker="Your growth path"
        title="Grow"
        intro="Short lessons picked for you. Each ends with something to try today."
        who="private"
        icon="sprout"
        color={look.accent}
      />

      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: space.lg,
          backgroundColor: colors.surface,
          borderRadius: 24,
          padding: space.lg,
        }}
      >
        <Ring
          value={yours.length ? tried / yours.length : 0}
          size={72}
          width={7}
          color={look.accent}
        >
          <Text style={{ fontFamily: font.heading, fontSize: 20, color: colors.text }}>
            {tried}
          </Text>
        </Ring>
        <View style={{ flex: 1, gap: 4 }}>
          <Kicker color={look.accent}>{`${tried} of ${yours.length} tried`}</Kicker>
          <Text
            style={{
              fontFamily: font.body,
              fontSize: 13,
              lineHeight: 19,
              color: colors.textSecondary,
            }}
          >
            Pick one, try it today, and come back to tell Coach how it went.
          </Text>
        </View>
      </View>

      <Segmented<"mine" | "explore">
        value={tab}
        onChange={setTab}
        options={[
          { id: "mine", label: "For you" },
          { id: "explore", label: "Explore" },
        ]}
      />

      {list.map((l) => (
        <LessonRow key={l.id} lesson={l} tried={state.growthTried.includes(l.id)} />
      ))}
      {list.length === 0 && (
        <Text style={{ fontFamily: font.body, fontSize: 13, color: colors.textSecondary }}>
          Lessons for this stage at your age are on the way.
        </Text>
      )}
    </Screen>
  );
}

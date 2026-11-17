import { router, useLocalSearchParams } from "expo-router";
import { Pressable, Text, View } from "react-native";
import { engineGuide } from "@surrender/shared/engine";
import { useCelebrate } from "@/components/celebrate";
import { GuidePlan } from "@/components/guide-plan";
import { Icon } from "@/components/icons";
import { Pill, Serif } from "@/components/kit";
import { Sources } from "@/components/sources";
import { Button, Screen } from "@/components/ui";
import { stageInfo } from "@/lib/look";
import { useLook } from "@/lib/look-context";
import { colors, font, space } from "@/lib/theme";
import { usePreview } from "@/preview/store";

/** A guide: someone's real question, a one-line answer, then exactly what to do. */
export default function GuideScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const guide = engineGuide(id ?? "");
  const look = useLook();
  const { state, update } = usePreview();
  const { toast, celebrate } = useCelebrate();
  if (!guide)
    return (
      <Screen>
        <Serif>That guide isn't here any more.</Serif>
      </Screen>
    );
  const saved = state.guidesSaved.includes(guide.id);
  const trying = state.guideSteps[guide.id] ?? [];

  function toggleStep(i: number) {
    if (!guide) return;
    const has = trying.includes(i);
    const nextSteps = has ? trying.filter((x) => x !== i) : [...trying, i];
    update((s) => ({ ...s, guideSteps: { ...s.guideSteps, [guide.id]: nextSteps } }));
    if (!has && nextSteps.length === guide.steps.length)
      celebrate({
        title: "You have a plan",
        line: "Every step ticked. Start with the first one today; small beats perfect.",
        icon: "target",
      });
    else if (!has) toast("On your list");
  }

  return (
    <Screen>
      <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
        <Pill label="What to do" color={look.accent} filled />
        <Pill
          label={`${guide.stages.map((s) => stageInfo[s].short).join(", ")} · ${guide.ages[0]}–${guide.ages[1]}`}
          color={look.accent2}
        />
      </View>
      <View style={{ gap: space.sm }}>
        <Serif size={25}>{`“${guide.ask}”`}</Serif>
        {guide.hinglishAsk && (
          <Text
            style={{
              fontFamily: font.body,
              fontSize: 14,
              lineHeight: 20,
              color: colors.textSecondary,
            }}
          >
            {guide.hinglishAsk}
          </Text>
        )}
      </View>

      <View
        style={{
          backgroundColor: `${look.accent}1F`,
          borderRadius: 26,
          padding: space.lg,
          gap: 8,
          borderWidth: 1,
          borderColor: `${look.accent}66`,
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Icon name="sparkle" size={16} color={look.accent} />
          <Text
            style={{
              fontFamily: font.bodySemibold,
              fontSize: 12,
              letterSpacing: 0.8,
              color: look.accent,
              textTransform: "uppercase",
            }}
          >
            Short answer
          </Text>
        </View>
        <Text
          style={{ fontFamily: font.headingBold, fontSize: 20, lineHeight: 27, color: colors.text }}
        >
          {guide.short}
        </Text>
      </View>

      <GuidePlan advice={guide} accent={look.accent} trying={trying} onToggleStep={toggleStep} />

      <View
        style={{
          backgroundColor: "rgba(255,255,255,0.04)",
          borderRadius: 22,
          padding: space.lg,
          gap: 6,
        }}
      >
        <Text style={{ fontFamily: font.bodySemibold, fontSize: 15, color: colors.jade }}>
          Why this works
        </Text>
        <Text style={{ fontFamily: font.body, fontSize: 15, lineHeight: 22, color: "#C9CFDA" }}>
          {guide.why}
        </Text>
        <Sources ids={guide.sourceIds} />
      </View>

      <Button
        label={saved ? "Saved to your guides" : "Save this guide"}
        icon={saved ? "check" : "plus"}
        variant={saved ? "quiet" : "primary"}
        onPress={() => {
          update((s) => ({
            ...s,
            guidesSaved: saved
              ? s.guidesSaved.filter((g) => g !== guide.id)
              : [...s.guidesSaved, guide.id],
          }));
          toast(saved ? "Removed from your guides" : "Saved to your guides");
        }}
      />
      <Button
        label="Talk it through with Coach"
        variant="quiet"
        icon="chat"
        onPress={() => router.push("/coach?mode=talk")}
      />
      <Pressable
        accessibilityRole="link"
        onPress={() => router.push("/library?kind=guides")}
        hitSlop={8}
      >
        <Text
          style={{
            fontFamily: font.bodySemibold,
            fontSize: 14,
            color: colors.textSecondary,
            textAlign: "center",
          }}
        >
          More guides for your stage
        </Text>
      </Pressable>
    </Screen>
  );
}

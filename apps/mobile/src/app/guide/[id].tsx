import { router, useLocalSearchParams } from "expo-router";
import { ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { engineGuide } from "@surrender/shared/engine";
import { GuidePlan } from "@/components/guide-plan";
import { IconButton, Kicker, Pill, Serif } from "@/components/kit";
import { Sources } from "@/components/sources";
import { Button } from "@/components/ui";
import { stageInfo } from "@/lib/look";
import { useLifeStage } from "@/lib/stage";
import { colors, font, space } from "@/lib/theme";
import { usePreview } from "@/preview/store";

/** A guide: someone's real question, a one-line answer, then exactly what to do. */
export default function GuideScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const guide = engineGuide(id ?? "");
  const { look } = useLifeStage();
  const { state, update } = usePreview();
  const back = () => (router.canGoBack() ? router.back() : router.replace("/coach"));
  if (!guide)
    return (
      <SafeAreaView
        style={{ flex: 1, backgroundColor: colors.ground, padding: space.xl, gap: space.lg }}
      >
        <Serif>That guide isn't here any more.</Serif>
        <Button label="Back to Coach" onPress={back} />
      </SafeAreaView>
    );
  const saved = state.guidesSaved.includes(guide.id);
  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: colors.ground }}
      edges={["top", "left", "right"]}
    >
      <ScrollView
        contentContainerStyle={{ padding: space.lg, gap: space.lg, paddingBottom: space.xxl }}
      >
        <IconButton icon="back" label="Back" onPress={back} />
        <View style={{ gap: space.sm }}>
          <Kicker color={look.accent}>
            {`What to do · ${guide.stages.map((s) => stageInfo[s].short).join(", ")} · ${guide.ages[0]}–${guide.ages[1]}`}
          </Kicker>
          <Serif size={24}>{`“${guide.ask}”`}</Serif>
          {guide.hinglishAsk && (
            <Text
              style={{
                fontFamily: font.body,
                fontSize: 14,
                fontStyle: "italic",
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
            borderRadius: 22,
            padding: space.lg,
            gap: 6,
            borderWidth: 1,
            borderColor: `${look.accent}55`,
          }}
        >
          <Kicker color={look.accent}>Short answer</Kicker>
          <Text
            style={{
              fontFamily: font.headingBold,
              fontSize: 18,
              lineHeight: 25,
              color: colors.text,
            }}
          >
            {guide.short}
          </Text>
        </View>
        <GuidePlan advice={guide} accent={look.accent} />
        <View style={{ gap: 6 }}>
          <Kicker color={colors.jade}>Why this works</Kicker>
          <Text style={{ fontFamily: font.body, fontSize: 15, lineHeight: 22, color: "#C9CFDA" }}>
            {guide.why}
          </Text>
        </View>
        <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
          <Pill label={guide.topic} color={look.accent2} />
        </View>
        <Button
          label={saved ? "Saved to your guides" : "Save this guide"}
          variant={saved ? "quiet" : "primary"}
          onPress={() =>
            update((s) => ({
              ...s,
              guidesSaved: saved
                ? s.guidesSaved.filter((g) => g !== guide.id)
                : [...s.guidesSaved, guide.id],
            }))
          }
        />
        <Button
          label="Talk it through with Coach"
          variant="quiet"
          onPress={() => router.push("/coach?mode=talk")}
        />
        <Sources ids={guide.sourceIds} />
      </ScrollView>
    </SafeAreaView>
  );
}

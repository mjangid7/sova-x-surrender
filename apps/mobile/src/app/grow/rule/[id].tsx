import { router, useLocalSearchParams } from "expo-router";
import { Text, View } from "react-native";
import { Kicker, Serif } from "@/components/kit";
import { Body, Button, Card, Heading, Small } from "@/components/ui";
import { colors, font, space } from "@/lib/theme";
import { evidenceInfo, ruleById, ruleCategories } from "@/preview/rules";
import { EvidenceBadge, RhythmCard, evidenceColor } from "@/preview/rules-ui";
import { usePreview } from "@/preview/store";
import { Callout, PreviewScreen } from "@/preview/ui";

/** One rule: what it is, what the evidence says, how to do it and one thing to try. */
export default function RuleDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { state, update } = usePreview();
  const rule = ruleById(id ?? "");
  if (!rule)
    return (
      <PreviewScreen title="Not found">
        <Button label="Back to the playbook" onPress={() => router.replace("/grow/rules")} />
      </PreviewScreen>
    );
  const trying = state.rulesTried.includes(rule.id);
  const c = evidenceColor(rule.evidence);
  const category = ruleCategories.find((x) => x.id === rule.category)?.label ?? "";

  function toggle() {
    update((s) => ({
      ...s,
      rulesTried: trying
        ? s.rulesTried.filter((x) => x !== rule?.id)
        : [...s.rulesTried, rule?.id ?? ""],
    }));
  }

  return (
    <PreviewScreen title={rule.title} who="private" intro={rule.line}>
      <View style={{ flexDirection: "row", gap: space.sm, alignItems: "center" }}>
        <EvidenceBadge evidence={rule.evidence} long />
        <Small>{category}</Small>
      </View>

      {rule.id === "two-two-two-two" && <RhythmCard />}

      <Card>
        <Kicker color={c}>What the evidence says</Kicker>
        <Body>{rule.why}</Body>
        <Small>{evidenceInfo[rule.evidence].detail}</Small>
      </Card>

      <Card>
        <Heading>How to do it</Heading>
        {rule.how.map((step, i) => (
          <View key={i} style={{ flexDirection: "row", gap: space.md }}>
            <Text style={{ fontFamily: font.heading, fontSize: 15, color: c, width: 18 }}>
              {i + 1}
            </Text>
            <View style={{ flex: 1 }}>
              <Body>{step}</Body>
            </View>
          </View>
        ))}
      </Card>

      <Callout title="Try in the next day" color={colors.primary}>
        <Serif size={18}>{rule.tryIt}</Serif>
      </Callout>

      <Button
        label={trying ? "Trying this · tap to stop" : "I'll try this"}
        variant={trying ? "quiet" : "primary"}
        onPress={toggle}
      />

      <Small>Source: {rule.source}</Small>
    </PreviewScreen>
  );
}

import { useState } from "react";
import { Text, View } from "react-native";
import { Card, Heading, Small } from "@/components/ui";
import { colors, font, space } from "@/lib/theme";
import {
  evidenceInfo,
  ruleCategories,
  rules,
  type Evidence,
  type RuleCategory,
} from "@/preview/rules";
import { EvidenceBadge, RhythmCard, RuleRow, RuleTip } from "@/preview/rules-ui";
import { usePreview } from "@/preview/store";
import { Chip, Chips, PreviewScreen } from "@/preview/ui";

const order: Evidence[] = ["strong", "good", "some", "practice", "unproven"];

/** The relationship playbook: rules and habits, each with an honest evidence label. */
export default function Rules() {
  const { state } = usePreview();
  const [category, setCategory] = useState<RuleCategory | "all">("all");
  const [showKey, setShowKey] = useState(false);
  const shown = rules
    .filter((r) => category === "all" || r.category === category)
    .sort((a, b) => order.indexOf(a.evidence) - order.indexOf(b.evidence));
  const tried = rules.filter((r) => state.rulesTried.includes(r.id));

  return (
    <PreviewScreen
      title="Relationship playbook"
      who="private"
      intro="Habits that help couples stay close, with how sure we are about each one. Strongest evidence first."
    >
      <RhythmCard />
      <RuleTip compact />

      <Card>
        <View
          style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}
        >
          <Heading>How sure are we?</Heading>
          <Text
            accessibilityRole="button"
            onPress={() => setShowKey((v) => !v)}
            style={{ fontFamily: font.bodySemibold, fontSize: 14, color: colors.primary }}
          >
            {showKey ? "Hide" : "Explain"}
          </Text>
        </View>
        {showKey ? (
          order.map((e) => (
            <View key={e} style={{ gap: 4, paddingVertical: 4 }}>
              <EvidenceBadge evidence={e} long />
              <Small>{evidenceInfo[e].detail}</Small>
            </View>
          ))
        ) : (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {order.map((e) => (
              <EvidenceBadge key={e} evidence={e} />
            ))}
          </View>
        )}
      </Card>

      {tried.length > 0 && (
        <Small>
          You're trying {tried.length}: {tried.map((r) => r.title).join(", ")}
        </Small>
      )}

      <Chips>
        <Chip label="All" selected={category === "all"} onPress={() => setCategory("all")} />
        {ruleCategories.map((c) => (
          <Chip
            key={c.id}
            label={c.label}
            selected={category === c.id}
            onPress={() => setCategory(c.id)}
          />
        ))}
      </Chips>

      <View style={{ gap: space.sm }}>
        {shown.map((r) => (
          <RuleRow key={r.id} rule={r} tried={state.rulesTried.includes(r.id)} />
        ))}
      </View>

      <Small>
        A guide, not a scorecard. If things feel unsafe or stuck, a counsellor can help more than
        any rule.
      </Small>
    </PreviewScreen>
  );
}

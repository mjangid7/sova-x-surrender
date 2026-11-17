import { router } from "expo-router";
import { Pressable, Text, View } from "react-native";
import { Icon, type IconName } from "@/components/icons";
import { Kicker, Ring } from "@/components/kit";
import { colors, font, radius, space } from "@/lib/theme";
import {
  cadenceStatus,
  cadences,
  dueText,
  evidenceInfo,
  nextDue,
  sampleRhythm,
  tipFor,
  type Cadence,
  type CadenceLog,
  type Evidence,
  type Rule,
  type RuleCategory,
  type TipSignals,
} from "./rules";
import { usePreview } from "./store";

export function evidenceColor(e: Evidence): string {
  const tone = evidenceInfo[e].tone;
  return tone === "muted" ? colors.textSecondary : colors[tone];
}

export const categoryIcon: Record<RuleCategory, IconName> = {
  time: "calendar",
  talk: "chat",
  conflict: "scale",
  closeness: "heart",
  rituals: "flame",
};

export const cadenceIcon: Record<Cadence, IconName> = {
  hours: "clock",
  date: "heart",
  getaway: "home",
  holiday: "trip",
};

export const cadenceColor: Record<Cadence, string> = {
  hours: colors.jade,
  date: colors.rose,
  getaway: colors.sky,
  holiday: colors.gold,
};

/** The rhythm log, falling back to sample history until the member logs something. */
export function useRhythm(): { log: CadenceLog[]; add(entry: Omit<CadenceLog, "id">): void } {
  const { state, update } = usePreview();
  const log = state.rhythm ?? sampleRhythm();
  return {
    log,
    add: (entry) =>
      update((s) => ({
        ...s,
        rhythm: [{ ...entry, id: `r${Date.now()}` }, ...(s.rhythm ?? sampleRhythm())],
      })),
  };
}

/** A small dot and label for how strong the evidence is. */
export function EvidenceBadge({ evidence, long }: { evidence: Evidence; long?: boolean }) {
  const c = evidenceColor(evidence);
  const steps = { strong: 4, good: 3, some: 2, practice: 1, unproven: 0 }[evidence];
  return (
    <View
      accessible
      accessibilityLabel={`Evidence: ${evidenceInfo[evidence].label}`}
      style={{
        alignSelf: "flex-start",
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        backgroundColor: `${c}22`,
        borderRadius: radius.pill,
        paddingHorizontal: 10,
        paddingVertical: 4,
      }}
    >
      <View style={{ flexDirection: "row", gap: 2 }}>
        {[0, 1, 2, 3].map((i) => (
          <View
            key={i}
            style={{
              width: 4,
              height: 6 + i * 2,
              borderRadius: 1,
              alignSelf: "flex-end",
              backgroundColor: i < steps ? c : `${c}44`,
            }}
          />
        ))}
      </View>
      <Text style={{ fontFamily: font.bodySemibold, fontSize: 12, color: c }}>
        {long ? evidenceInfo[evidence].label : evidenceInfo[evidence].short}
      </Text>
    </View>
  );
}

/** A rule in a list: icon tile, title, one line and its evidence. */
export function RuleRow({ rule, tried }: { rule: Rule; tried?: boolean }) {
  const c = evidenceColor(rule.evidence);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${rule.title}. ${rule.line}. ${evidenceInfo[rule.evidence].label}`}
      onPress={() => router.push({ pathname: "/grow/rule/[id]", params: { id: rule.id } })}
      style={({ pressed }) => ({
        backgroundColor: colors.surface,
        borderRadius: 22,
        padding: space.md,
        flexDirection: "row",
        gap: space.md,
        opacity: pressed ? 0.8 : 1,
      })}
    >
      <View
        style={{
          width: 44,
          height: 44,
          borderRadius: 14,
          backgroundColor: `${c}22`,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Icon name={categoryIcon[rule.category]} size={20} color={c} />
      </View>
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={{ fontFamily: font.headingBold, fontSize: 16, color: colors.text }}>
          {rule.title}
        </Text>
        <Text
          style={{
            fontFamily: font.body,
            fontSize: 13,
            lineHeight: 18,
            color: colors.textSecondary,
          }}
        >
          {rule.line}
        </Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm, marginTop: 2 }}>
          <EvidenceBadge evidence={rule.evidence} />
          {tried && (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
              <Icon name="check" size={13} color={colors.jade} stroke={3} />
              <Text style={{ fontFamily: font.bodySemibold, fontSize: 12, color: colors.jade }}>
                Trying
              </Text>
            </View>
          )}
        </View>
      </View>
      <View style={{ justifyContent: "center" }}>
        <Icon name="chevron" size={18} color={colors.textSecondary} />
      </View>
    </Pressable>
  );
}

/**
 * One tip chosen for the moment, with why it's showing. Used on Today; built to drop into
 * the partner chat too (pass `conflict` or `partnerStressed` from the chat's own signals).
 */
export function RuleTip(props: Omit<TipSignals, "rhythm"> & { compact?: boolean }) {
  const { log } = useRhythm();
  const { rule, reason } = tipFor({ ...props, rhythm: log });
  const c = evidenceColor(rule.evidence);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Tip. ${reason}. ${rule.title}. ${rule.tryIt}`}
      onPress={() => router.push({ pathname: "/grow/rule/[id]", params: { id: rule.id } })}
      style={({ pressed }) => ({
        backgroundColor: colors.surface,
        borderRadius: props.compact ? 18 : 24,
        padding: props.compact ? space.md : space.lg,
        gap: space.sm,
        borderLeftWidth: 3,
        borderLeftColor: c,
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
        <Kicker color={c}>Tip · {reason}</Kicker>
        <EvidenceBadge evidence={rule.evidence} />
      </View>
      <Text style={{ fontFamily: font.headingBold, fontSize: 17, color: colors.text }}>
        {rule.title}
      </Text>
      <Text
        style={{ fontFamily: font.body, fontSize: 14, lineHeight: 20, color: colors.textSecondary }}
      >
        Try: {rule.tryIt}
      </Text>
    </Pressable>
  );
}

/** The 2-2-2-2 rhythm at a glance: four rings, and what's due next. */
export function RhythmCard() {
  const { log } = useRhythm();
  const next = nextDue(log);
  const spec = cadences.find((c) => c.id === next.id);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Our 2-2-2-2 rhythm. Next: ${spec?.label}, ${dueText(next)}`}
      onPress={() => router.push("/us/rhythm")}
      style={({ pressed }) => ({
        backgroundColor: colors.surface,
        borderRadius: 24,
        padding: space.lg,
        gap: space.md,
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
        <Kicker>Our 2-2-2-2 rhythm</Kicker>
        <Icon name="chevron" size={18} color={colors.textSecondary} />
      </View>
      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
        {cadences.map((c) => {
          const s = cadenceStatus(c.id, log);
          const late = c.id !== "hours" && s.daysLeft < 0;
          return (
            <View key={c.id} style={{ alignItems: "center", gap: 6, flex: 1 }}>
              <Ring
                value={s.progress}
                size={54}
                width={5}
                color={late ? colors.danger : cadenceColor[c.id]}
              >
                <Icon
                  name={cadenceIcon[c.id]}
                  size={18}
                  color={late ? colors.danger : cadenceColor[c.id]}
                />
              </Ring>
              <Text
                numberOfLines={1}
                style={{ fontFamily: font.bodySemibold, fontSize: 11, color: colors.textSecondary }}
              >
                {c.short}
              </Text>
            </View>
          );
        })}
      </View>
      <Text style={{ fontFamily: font.body, fontSize: 14, color: colors.text }}>
        <Text style={{ fontFamily: font.bodySemibold }}>Next: {spec?.label}</Text> · {dueText(next)}
      </Text>
    </Pressable>
  );
}

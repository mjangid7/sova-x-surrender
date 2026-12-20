import { Pressable, Text, View } from "react-native";
import type { Situation } from "@surrender/shared/engine";
import { Icon } from "@/components/icons";
import { Kicker } from "@/components/kit";
import { useLook } from "@/lib/look-context";
import { situationGroups, situationInfo } from "@/lib/situation";
import { colors, font, space } from "@/lib/theme";

/** Every "where are you right now?" option, in four groups. */
export function SituationPicker(props: {
  value: Situation | undefined;
  onChange(s: Situation): void;
}) {
  const look = useLook();
  return (
    <View style={{ gap: space.md }}>
      {situationGroups.map((group) => (
        <View key={group.title} style={{ gap: 8 }}>
          <Kicker color={colors.textSecondary}>{group.title}</Kicker>
          {group.items.map((s) => {
            const info = situationInfo[s];
            const on = props.value === s;
            return (
              <Pressable
                key={s}
                accessibilityRole="radio"
                accessibilityState={{ selected: on }}
                accessibilityLabel={`${info.label}. ${info.detail}`}
                onPress={() => props.onChange(s)}
                style={({ pressed }) => ({
                  flexDirection: "row",
                  alignItems: "center",
                  gap: space.md,
                  borderRadius: 18,
                  padding: space.md,
                  borderWidth: 2,
                  borderColor: on ? look.accent : colors.surfaceRaised,
                  backgroundColor: on ? "#1E2836" : colors.surface,
                  opacity: pressed ? 0.85 : 1,
                })}
              >
                <View
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 14,
                    backgroundColor: on ? `${look.accent}33` : colors.surfaceRaised,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Icon name={info.icon} size={20} color={look.accent} />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={{ fontFamily: font.headingBold, fontSize: 16, color: colors.text }}>
                    {info.label}
                  </Text>
                  <Text
                    style={{ fontFamily: font.body, fontSize: 13, color: colors.textSecondary }}
                  >
                    {info.detail}
                  </Text>
                </View>
                {on && <Icon name="check" size={18} color={look.accent} stroke={3} />}
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

/** "Do you have children?" as a simple yes/no row. */
export function KidsToggle(props: { value: boolean; onChange(v: boolean): void }) {
  const look = useLook();
  return (
    <View style={{ flexDirection: "row", gap: 8 }}>
      {[
        { v: false, label: "No children" },
        { v: true, label: "I have children" },
      ].map((o) => {
        const on = props.value === o.v;
        return (
          <Pressable
            key={o.label}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            onPress={() => props.onChange(o.v)}
            style={{
              flex: 1,
              minHeight: 44,
              borderRadius: 14,
              alignItems: "center",
              justifyContent: "center",
              borderWidth: 1.5,
              borderColor: on ? look.accent : colors.line,
              backgroundColor: on ? `${look.accent}1A` : "transparent",
            }}
          >
            <Text
              style={{
                fontFamily: font.bodySemibold,
                fontSize: 14,
                color: on ? colors.text : colors.textSecondary,
              }}
            >
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

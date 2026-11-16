import { Text, View } from "react-native";
import type { Advice } from "@surrender/shared/engine";
import { Icon, type IconName } from "@/components/icons";
import { Kicker } from "@/components/kit";
import { colors, font, space } from "@/lib/theme";

/** The "what to do" output: steps, words to say, what to avoid, and when to get help. */
export function GuidePlan({ advice, accent }: { advice: Advice; accent: string }) {
  return (
    <View style={{ gap: space.md }}>
      <Block icon="target" title="What to do" color={accent}>
        {advice.steps.map((step, i) => (
          <View key={i} style={{ flexDirection: "row", gap: space.sm }}>
            <View
              style={{
                width: 24,
                height: 24,
                borderRadius: 12,
                backgroundColor: `${accent}33`,
                alignItems: "center",
                justifyContent: "center",
                marginTop: 1,
              }}
            >
              <Text style={{ fontFamily: font.bodySemibold, fontSize: 12, color: accent }}>
                {i + 1}
              </Text>
            </View>
            <Line>{step}</Line>
          </View>
        ))}
      </Block>
      <Block icon="chat" title="Words you can use" color={colors.sky}>
        {advice.say.map((line, i) => (
          <View
            key={i}
            style={{
              alignSelf: "flex-start",
              backgroundColor: "#22304A",
              borderRadius: 16,
              borderBottomLeftRadius: 4,
              paddingHorizontal: 12,
              paddingVertical: 8,
            }}
          >
            <Text style={{ fontFamily: font.body, fontSize: 15, lineHeight: 21, color: "#DCE6FA" }}>
              “{line.replace(/^["“]|["”]$/g, "")}”
            </Text>
          </View>
        ))}
      </Block>
      <Block icon="close" title="Try not to" color={colors.textSecondary}>
        {advice.avoid.map((line, i) => (
          <Line key={i} muted>
            {`• ${line}`}
          </Line>
        ))}
      </Block>
      {!!advice.redFlags?.length && (
        <Block icon="shield" title="Red flags" color={colors.danger}>
          {advice.redFlags.map((line, i) => (
            <Line key={i}>{`• ${line}`}</Line>
          ))}
        </Block>
      )}
      {advice.getHelp && (
        <Block icon="shield" title="Get help" color={colors.rose}>
          <Line>{advice.getHelp}</Line>
        </Block>
      )}
    </View>
  );
}

function Block(props: { icon: IconName; title: string; color: string; children: React.ReactNode }) {
  return (
    <View style={{ backgroundColor: colors.surface, borderRadius: 22, padding: space.lg, gap: 10 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Icon name={props.icon} size={16} color={props.color} />
        <Kicker color={props.color}>{props.title}</Kicker>
      </View>
      {props.children}
    </View>
  );
}

function Line({ children, muted }: { children: string; muted?: boolean }) {
  return (
    <Text
      style={{
        flex: 1,
        fontFamily: font.body,
        fontSize: 15,
        lineHeight: 22,
        color: muted ? colors.textSecondary : colors.text,
      }}
    >
      {children}
    </Text>
  );
}

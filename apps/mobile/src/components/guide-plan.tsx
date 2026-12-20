import type { ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import type { Advice } from "@surrender/shared/engine";
import { Icon, type IconName } from "@/components/icons";
import { colors, font, space } from "@/lib/theme";

/**
 * The "what to do" output: steps, words to say, what to avoid, and when to get help.
 * With `onToggleStep`, each step can be ticked as "I'll try this".
 */
export function GuidePlan(props: {
  advice: Advice;
  accent: string;
  trying?: number[];
  onToggleStep?(index: number): void;
}) {
  const { advice, accent } = props;
  const trying = props.trying ?? [];
  return (
    <View style={{ gap: space.md }}>
      <Block
        icon="target"
        title={props.onToggleStep ? "What to do · tap the ones you'll try" : "What to do"}
        color={accent}
      >
        {advice.steps.map((step, i) => {
          const on = trying.includes(i);
          const row = (
            <>
              <View
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: 15,
                  backgroundColor: on ? accent : `${accent}2B`,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {on ? (
                  <Icon name="check" size={15} color={colors.ground} stroke={3} />
                ) : (
                  <Text style={{ fontFamily: font.bodySemibold, fontSize: 14, color: accent }}>
                    {i + 1}
                  </Text>
                )}
              </View>
              <Line>{step}</Line>
            </>
          );
          return props.onToggleStep ? (
            <Pressable
              key={i}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on }}
              accessibilityLabel={step}
              onPress={() => props.onToggleStep?.(i)}
              style={({ pressed }) => ({
                flexDirection: "row",
                gap: space.md,
                alignItems: "flex-start",
                paddingVertical: 6,
                opacity: pressed ? 0.7 : 1,
              })}
            >
              {row}
            </Pressable>
          ) : (
            <View key={i} style={{ flexDirection: "row", gap: space.md, paddingVertical: 4 }}>
              {row}
            </View>
          );
        })}
      </Block>
      <Block icon="chat" title="Words you can use" color={colors.sky}>
        {advice.say.map((line, i) => (
          <View
            key={i}
            style={{
              alignSelf: "flex-start",
              backgroundColor: "#22304A",
              borderRadius: 20,
              borderBottomLeftRadius: 6,
              paddingHorizontal: 14,
              paddingVertical: 10,
            }}
          >
            <Text
              selectable
              style={{ fontFamily: font.body, fontSize: 16, lineHeight: 22, color: "#DCE6FA" }}
            >
              “{line.replace(/^["“]|["”]$/g, "")}”
            </Text>
          </View>
        ))}
      </Block>
      <Block icon="close" title="Try not to" color="#B7A0A0">
        {advice.avoid.map((line, i) => (
          <Line key={i} muted>
            {`•  ${line}`}
          </Line>
        ))}
      </Block>
      {!!advice.redFlags?.length && (
        <Block icon="shield" title="Red flags" color={colors.danger} tint>
          {advice.redFlags.map((line, i) => (
            <Line key={i}>{`•  ${line}`}</Line>
          ))}
        </Block>
      )}
      {advice.getHelp && (
        <Block icon="shield" title="Get help" color={colors.rose} tint>
          <Line>{advice.getHelp}</Line>
        </Block>
      )}
    </View>
  );
}

function Block(props: {
  icon: IconName;
  title: string;
  color: string;
  tint?: boolean;
  children: ReactNode;
}) {
  return (
    <View
      style={{
        backgroundColor: props.tint ? `${props.color}17` : colors.surface,
        borderRadius: 26,
        padding: space.lg,
        gap: 10,
        borderWidth: 1,
        borderColor: props.tint ? `${props.color}55` : "rgba(255,255,255,0.05)",
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Icon name={props.icon} size={16} color={props.color} />
        <Text
          style={{
            fontFamily: font.bodySemibold,
            fontSize: 12,
            letterSpacing: 0.8,
            color: props.color,
            textTransform: "uppercase",
          }}
        >
          {props.title}
        </Text>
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
        fontSize: 16,
        lineHeight: 23,
        color: muted ? colors.textSecondary : colors.text,
      }}
    >
      {children}
    </Text>
  );
}

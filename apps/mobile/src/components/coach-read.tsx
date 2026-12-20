import { Text, View } from "react-native";
import { Orb } from "@/components/kit";
import type { AiAnswer } from "@/learn/ai-cache";
import { useLook } from "@/lib/look-context";
import { colors, font, space } from "@/lib/theme";

/** The coach's short read of a set of answers. Looks the same whether cached or new. */
export function CoachRead({
  answer,
  title = "Your coach's read",
}: {
  answer: AiAnswer | null;
  title?: string;
}) {
  const look = useLook();
  if (!answer?.text) return null;
  return (
    <View style={{ flexDirection: "row", gap: space.md, alignItems: "flex-start" }}>
      <Orb size={40} color={look.accent} />
      <View
        style={{
          flex: 1,
          backgroundColor: colors.surface,
          borderRadius: 22,
          borderTopLeftRadius: 8,
          padding: space.lg,
          gap: 6,
        }}
      >
        <Text style={{ fontFamily: font.bodySemibold, fontSize: 13, color: look.accent }}>
          {title}
        </Text>
        <Text style={{ fontFamily: font.serif, fontSize: 17, lineHeight: 25, color: colors.text }}>
          {answer.text}
        </Text>
      </View>
    </View>
  );
}

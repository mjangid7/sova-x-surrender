import { Text, View } from "react-native";
import { citeSources } from "@surrender/shared/engine";
import { Kicker } from "@/components/kit";
import { colors, font, space } from "@/lib/theme";

/** The research and books an item draws on. */
export function Sources({ ids }: { ids: readonly string[] }) {
  const cited = citeSources(ids);
  if (!cited.length) return null;
  return (
    <View style={{ gap: 4, paddingTop: space.sm }}>
      <Kicker color={colors.textSecondary}>Where this comes from</Kicker>
      {cited.map((c) => (
        <Text
          key={c}
          style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: "#8D97A8" }}
        >
          {c}
        </Text>
      ))}
    </View>
  );
}

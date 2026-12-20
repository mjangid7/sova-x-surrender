import { router, useLocalSearchParams } from "expo-router";
import { ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Icon } from "@/components/icons";
import { IconButton, Ring, RowCard, Scene } from "@/components/kit";
import { storiesIn, storyMinutes, trackOf, type TrackId } from "@/learn/stories";
import { colors, font, space } from "@/lib/theme";
import { usePreview } from "@/preview/store";

/** One track: its stories in order, each with a small scene. */
export default function TrackScreen() {
  const { track: id } = useLocalSearchParams<{ track: TrackId }>();
  const track = trackOf(id ?? "talk");
  const list = storiesIn(track.id);
  const { state } = usePreview();
  const read = new Set(state.storiesRead);
  const practiced = new Set(state.practiced);
  const done = list.filter((s) => read.has(s.id)).length;
  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: colors.ground }}
      edges={["top", "left", "right"]}
    >
      <ScrollView
        contentContainerStyle={{ padding: space.lg, gap: space.md, paddingBottom: space.xxl }}
      >
        <IconButton
          icon="back"
          label="Back"
          onPress={() => (router.canGoBack() ? router.back() : router.replace("/coach"))}
        />
        <View style={{ flexDirection: "row", alignItems: "center", gap: space.lg }}>
          <Ring value={done / list.length} size={72} width={7} color={track.color}>
            <Icon name={track.icon} size={28} color={track.color} />
          </Ring>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={{ fontFamily: font.heading, fontSize: 28, color: colors.text }}>
              {track.name}
            </Text>
            <Text style={{ fontFamily: font.body, fontSize: 14, color: colors.textSecondary }}>
              {track.blurb} · {done} of {list.length} read
            </Text>
          </View>
        </View>
        <View style={{ height: space.sm }} />
        {list.map((s, i) => (
          <RowCard
            key={s.id}
            kicker={`${i + 1} · ${storyMinutes(s)} min${practiced.has(s.id) ? " · practised" : read.has(s.id) ? " · read" : ""}`}
            kickerColor={read.has(s.id) ? colors.jade : track.color}
            title={s.title}
            detail={s.hook}
            left={
              <View style={{ width: 72, height: 72, borderRadius: 16, overflow: "hidden" }}>
                <Scene
                  width={72}
                  height={72}
                  left={colors.rose}
                  right={colors.gold}
                  prop={s.frames[0]?.prop}
                />
              </View>
            }
            onPress={() => router.push({ pathname: "/story/[id]", params: { id: s.id } })}
          />
        ))}
        <Text
          style={{
            fontFamily: font.body,
            fontSize: 13,
            color: colors.textSecondary,
            textAlign: "center",
          }}
        >
          Stories are made up. The ideas come from relationship research.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

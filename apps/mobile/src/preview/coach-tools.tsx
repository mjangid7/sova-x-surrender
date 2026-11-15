import { router, type Href } from "expo-router";
import { Pressable, ScrollView, Text } from "react-native";
import { colors, font, radius, space } from "@/lib/theme";

const tools: { icon: string; label: string; href: Href }[] = [
  { icon: "⚖", label: "Second opinion", href: "/coach/second-opinion" },
  { icon: "◐", label: "What can I control?", href: "/coach/clarity" },
  { icon: "≋", label: "Calm down", href: "/coach/calm" },
  { icon: "✉", label: "Help me reply", href: "/coach/reply" },
  { icon: "❂", label: "Wisdom lenses", href: "/coach/lenses" },
  { icon: "🎙", label: "Talk it out", href: "/coach/vent" },
  { icon: "⌕", label: "Read a chat", href: "/coach/import" },
  { icon: "✚", label: "Find a counsellor", href: "/coach/counsellors" },
];

/** Coach tools: guided flows that sit beside the open conversation. */
export function CoachTools() {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ gap: space.sm, paddingVertical: space.xs }}
    >
      {tools.map((t) => (
        <Pressable
          key={t.label}
          accessibilityRole="button"
          onPress={() => router.push(t.href)}
          style={{
            flexDirection: "row",
            gap: 6,
            alignItems: "center",
            backgroundColor: colors.surface,
            borderRadius: radius.pill,
            paddingHorizontal: space.md,
            paddingVertical: space.sm,
          }}
        >
          <Text style={{ color: colors.primary, fontSize: 15 }}>{t.icon}</Text>
          <Text style={{ fontFamily: font.bodySemibold, fontSize: 14, color: colors.text }}>
            {t.label}
          </Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

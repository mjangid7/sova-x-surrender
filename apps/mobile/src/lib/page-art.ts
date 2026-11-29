import { usePathname } from "expo-router";
import type { IconName } from "@/components/icons";
import { useLook } from "@/lib/look-context";
import { colors } from "@/lib/theme";

type Tone = "accent" | "accent2" | "jade" | "rose" | "sky" | "gold";

/** Each inner page's own picture and colour, so pages are told apart at a glance. */
const art: [prefix: string, icon: IconName, tone: Tone][] = [
  ["/checkin", "sun", "accent"],
  ["/stage", "compass", "accent"],
  ["/growth", "sprout", "accent"],
  ["/checkup", "check", "accent"],
  ["/for-you", "sparkle", "accent"],
  ["/ai-cache", "sparkle", "sky"],
  ["/untangle", "compass", "accent"],
  ["/settings", "settings", "sky"],
  ["/reflections", "book", "jade"],
  ["/coach/calm", "wind", "jade"],
  ["/coach/clarity", "compass", "gold"],
  ["/coach/reply", "chat", "rose"],
  ["/coach/vent", "mic", "sky"],
  ["/coach/second-opinion", "scale", "gold"],
  ["/coach/lenses", "quote", "jade"],
  ["/coach/import", "photo", "sky"],
  ["/coach/counsellors", "shield", "rose"],
  ["/today/wisdom", "quote", "gold"],
  ["/today/rituals", "flame", "jade"],
  ["/today/review", "moon", "sky"],
  ["/grow/goal", "target", "gold"],
  ["/grow/feelings", "heart", "rose"],
  ["/grow/insights", "sparkle", "jade"],
  ["/grow/path", "trip", "sky"],
  ["/grow/milestones", "flame", "gold"],
  ["/grow/visits", "family", "gold"],
  ["/grow/cycle", "flower", "rose"],
  ["/grow/direction", "compass", "jade"],
  ["/grow/rules", "book", "gold"],
  ["/grow/rule", "book", "gold"],
  ["/us/question", "chat", "rose"],
  ["/us/chat", "chat", "rose"],
  ["/us/mood", "heart", "rose"],
  ["/us/dates", "calendar", "gold"],
  ["/us/rhythm", "calendar", "rose"],
  ["/us/play", "dice", "accent2"],
  ["/us/topic", "chat", "sky"],
  ["/us/agreement", "deal", "jade"],
  ["/us/weekly", "calendar", "jade"],
  ["/us/hard-day", "moon", "sky"],
  ["/us/voice", "mic", "sky"],
  ["/us/room", "people", "rose"],
  ["/us/vault", "lock", "gold"],
  ["/us/circle", "family", "jade"],
  ["/us/cycle", "flower", "rose"],
  ["/us/landscape", "compass", "sky"],
  ["/us/issue-map", "compass", "sky"],
  ["/us/memory", "book", "jade"],
  ["/us/journeys", "trip", "gold"],
  ["/us/templates", "deal", "jade"],
  ["/us/intake", "lock", "sky"],
  ["/us/invite", "letter", "rose"],
  ["/us/plan", "sparkle", "gold"],
  ["/us/compare", "scale", "jade"],
  ["/match", "heart", "rose"],
  ["/login/code", "lock", "accent"],
  ["/login", "chat", "accent"],
  ["/invite", "letter", "rose"],
  ["/lesson", "book", "sky"],
  ["/expectations", "scale", "gold"],
  ["/library", "book", "accent"],
  ["/year", "calendar", "accent2"],
  ["/guide", "compass", "accent"],
  ["/reflect", "chat", "accent"],
  ["/try", "sparkle", "gold"],
];

export function useTone(tone: Tone): string {
  const look = useLook();
  return tone === "accent"
    ? look.accent
    : tone === "accent2"
      ? look.accent2
      : (colors[tone] as string);
}

export function usePageArt(): { icon: IconName; color: string } {
  const path = usePathname();
  const look = useLook();
  const hit = art.find(([prefix]) => path.startsWith(prefix));
  const tone = hit?.[2] ?? "accent";
  return {
    icon: hit?.[1] ?? "sparkle",
    color:
      tone === "accent"
        ? look.accent
        : tone === "accent2"
          ? look.accent2
          : (colors[tone] as string),
  };
}

import { router } from "expo-router";
import { Choice, Small } from "@/components/ui";
import { today } from "@/lib/dates";
import { struggles } from "@/preview/content";
import { usePreview } from "@/preview/store";
import { PreviewScreen } from "@/preview/ui";

/** Struggle-based start (Virtus): what's weighing on you routes to a 7-day path. */
export default function Paths() {
  const { state, update } = usePreview();
  return (
    <PreviewScreen title="What's weighing on you right now?" who="private">
      <Small>
        Pick one. You'll get a seven-day path, five minutes a day. You can switch any time.
      </Small>
      {struggles.map((s) => (
        <Choice
          key={s.id}
          label={s.name}
          detail={`Day 1: ${s.days[0]}`}
          selected={state.path?.struggle === s.id}
          onPress={() => {
            update((st) => ({ ...st, path: { struggle: s.id, start: today(), done: [] } }));
            router.replace("/grow/path");
          }}
        />
      ))}
    </PreviewScreen>
  );
}

import { router } from "expo-router";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Body, Button, Card, Field, Heading, Small } from "@/components/ui";
import { colors, font, space } from "@/lib/theme";
import { struggles } from "@/preview/content";
import { usePreview } from "@/preview/store";
import { Callout, PreviewScreen } from "@/preview/ui";

/** A 7-day starter path: guided prompts that open up to free writing (Virtus, Vesper plans). */
export default function Path() {
  const { state, update } = usePreview();
  const path = state.path ? struggles.find((s) => s.id === state.path?.struggle) : null;
  const done = state.path?.done ?? [];
  const [open, setOpen] = useState(Math.min(6, done.length));
  const [text, setText] = useState("");
  if (!path) {
    return (
      <PreviewScreen title="No path yet">
        <Button label="Choose a path" onPress={() => router.replace("/grow/paths")} />
      </PreviewScreen>
    );
  }
  const title = path.days[open] ?? "";
  const isDone = done.includes(open);
  return (
    <PreviewScreen title={path.name} who="private" intro={`${done.length} of 7 days done`}>
      <View style={{ flexDirection: "row", gap: space.sm }}>
        {path.days.map((_, i) => (
          <Pressable
            key={i}
            accessibilityRole="button"
            accessibilityLabel={`Day ${i + 1}`}
            onPress={() => setOpen(i)}
            style={{
              flex: 1,
              height: 36,
              borderRadius: 8,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: done.includes(i)
                ? colors.aligned
                : i === open
                  ? colors.primary
                  : colors.surface,
            }}
          >
            <Text
              style={{
                fontFamily: font.bodySemibold,
                color: done.includes(i) || i === open ? colors.surface : colors.text,
              }}
            >
              {i + 1}
            </Text>
          </Pressable>
        ))}
      </View>
      <Card>
        <Small>Day {open + 1}</Small>
        <Heading>{title}</Heading>
        <Body>
          Read this slowly, then write for two minutes. There's no right answer. On days 6 and 7 the
          prompt gets shorter, because by then you'll know what to write.
        </Body>
      </Card>
      {isDone ? (
        <Callout title="Done">
          <Small>
            You finished this day. The coach will follow up on anything you committed to.
          </Small>
        </Callout>
      ) : (
        <>
          <Field
            label={open >= 5 ? "Write freely" : "Your reflection"}
            value={text}
            onChangeText={setText}
            multiline
          />
          <Button
            label="Finish today"
            disabled={!text.trim()}
            onPress={() => {
              update((s) =>
                s.path
                  ? { ...s, path: { ...s.path, done: [...new Set([...s.path.done, open])] } }
                  : s,
              );
              setText("");
              setOpen((o) => Math.min(6, o + 1));
            }}
          />
        </>
      )}
    </PreviewScreen>
  );
}

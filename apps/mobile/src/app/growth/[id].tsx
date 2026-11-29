import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState, type ReactNode } from "react";
import { Text, View } from "react-native";
import { useCelebrate } from "@/components/celebrate";
import { Icon, type IconName } from "@/components/icons";
import { Kicker, Pill, Serif } from "@/components/kit";
import { Button, Field, Screen } from "@/components/ui";
import { growthLesson } from "@/learn/growth";
import { stageInfo } from "@/lib/look";
import { useLook } from "@/lib/look-context";
import { colors, font, space } from "@/lib/theme";
import { today } from "@/preview/content";
import { usePreview } from "@/preview/store";

/** One growth lesson: the idea, why it holds, one thing to try, a line to say, a question. */
export default function GrowthLessonScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const lesson = growthLesson(id ?? "");
  const look = useLook();
  const { state, update } = usePreview();
  const { toast, celebrate } = useCelebrate();
  const saved = lesson ? state.growthNotes[lesson.id]?.text : undefined;
  const [note, setNote] = useState(saved ?? "");
  useEffect(() => setNote(saved ?? ""), [saved]);

  if (!lesson)
    return (
      <Screen>
        <Serif>That lesson isn't here any more.</Serif>
      </Screen>
    );
  const trying = state.growthTried.includes(lesson.id);

  function toggleTry() {
    if (!lesson) return;
    update((s) => ({
      ...s,
      growthTried: trying
        ? s.growthTried.filter((x) => x !== lesson.id)
        : [...s.growthTried, lesson.id],
    }));
    if (trying) toast("Taken off your list");
    else if (state.growthTried.length === 0)
      celebrate({
        title: "Your first one",
        line: "Small and today beats big and someday. Come back and tell Coach how it went.",
        icon: "sprout",
      });
    else toast("On your list for today");
  }

  function saveNote() {
    if (!lesson || !note.trim()) return;
    update((s) => ({
      ...s,
      growthNotes: { ...s.growthNotes, [lesson.id]: { text: note.trim(), at: today() } },
    }));
    toast("Saved, only you can see it");
  }

  return (
    <Screen>
      <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
        <Pill
          label={`${lesson.stages.length === 4 ? "Every stage" : lesson.stages.map((s) => stageInfo[s].short).join(", ")} · ${lesson.ages[0]}–${lesson.ages[1]}`}
          color={look.accent2}
        />
      </View>
      <View style={{ gap: space.sm }}>
        <Serif size={26}>{lesson.title}</Serif>
        <Text
          style={{
            fontFamily: font.body,
            fontSize: 15,
            lineHeight: 21,
            color: colors.textSecondary,
          }}
        >
          {lesson.hook}
        </Text>
      </View>

      <Block icon="sparkle" label="The idea" color={look.accent} tinted>
        <Text style={{ fontFamily: font.body, fontSize: 16, lineHeight: 24, color: colors.text }}>
          {lesson.insight}
        </Text>
      </Block>

      <Block icon="target" label="Try this today" color={look.accent}>
        <Text
          style={{ fontFamily: font.headingBold, fontSize: 18, lineHeight: 25, color: colors.text }}
        >
          {lesson.tryThis}
        </Text>
        <Button
          label={trying ? "I'm trying this" : "I'll try it"}
          icon={trying ? "check" : "plus"}
          variant={trying ? "quiet" : "primary"}
          onPress={toggleTry}
        />
      </Block>

      <Block icon="chat" label="Words you could use" color={colors.rose}>
        <Serif size={19}>{`“${lesson.say}”`}</Serif>
      </Block>

      <View style={{ gap: space.sm }}>
        <Kicker color={look.accent2}>Ask yourself</Kicker>
        <Serif size={20}>{lesson.ask}</Serif>
        <Field
          label="Your answer (only you see it)"
          value={note}
          onChangeText={setNote}
          multiline
          maxLength={1000}
        />
        <Button
          label={saved && saved === note.trim() ? "Saved" : "Save my answer"}
          variant="quiet"
          disabled={!note.trim() || saved === note.trim()}
          onPress={saveNote}
        />
      </View>

      <View
        style={{
          backgroundColor: "rgba(255,255,255,0.04)",
          borderRadius: 22,
          padding: space.lg,
          gap: 6,
        }}
      >
        <Text style={{ fontFamily: font.bodySemibold, fontSize: 15, color: colors.jade }}>
          Why this works
        </Text>
        <Text style={{ fontFamily: font.body, fontSize: 15, lineHeight: 22, color: "#C9CFDA" }}>
          {lesson.why}
        </Text>
        <Kicker color={colors.textSecondary}>Where this comes from</Kicker>
        <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: "#8D97A8" }}>
          {lesson.source}
        </Text>
        {lesson.for !== "everyone" && (
          <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: "#8D97A8" }}>
            A common pattern, not a rule about every {lesson.for === "men" ? "man" : "woman"}.
          </Text>
        )}
      </View>

      <Button
        label="Talk it through with Coach"
        variant="quiet"
        icon="chat"
        onPress={() => router.push("/coach?mode=talk")}
      />
      <Button label="More lessons for you" variant="quiet" onPress={() => router.push("/growth")} />
    </Screen>
  );
}

function Block(props: {
  icon: IconName;
  label: string;
  color: string;
  tinted?: boolean;
  children: ReactNode;
}) {
  return (
    <View
      style={{
        backgroundColor: props.tinted ? `${props.color}1F` : colors.surface,
        borderRadius: 24,
        padding: space.lg,
        gap: space.sm,
        borderWidth: props.tinted ? 1 : 0,
        borderColor: `${props.color}66`,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Icon name={props.icon} size={16} color={props.color} />
        <Kicker color={props.color}>{props.label}</Kicker>
      </View>
      {props.children}
    </View>
  );
}

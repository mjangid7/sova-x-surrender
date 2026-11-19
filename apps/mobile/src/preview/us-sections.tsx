import { router, type Href } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { Icon, type IconName } from "@/components/icons";
import {
  Dial,
  Initial,
  Kicker,
  Pill,
  RowCard,
  Segmented,
  type Temperature,
} from "@/components/kit";
import { Button, Card, Heading } from "@/components/ui";
import { colors, font, radius, space } from "@/lib/theme";
import { PARTNER, daysBetween, questions, today } from "./content";
import { usePreview } from "./store";
import { RhythmCard } from "./rules-ui";
import { ChatEntry } from "./chat-ui";
import { LinkRow } from "./ui";
import { at } from "@/lib/at";

const temps: { key: Temperature; label: string; detail: string; cta: string; href: Href }[] = [
  {
    key: "calm",
    label: "Calm",
    detail: "A good time to open something that's been waiting.",
    cta: "Open a topic",
    href: "/us/topic/new",
  },
  {
    key: "simmering",
    label: "Simmering",
    detail: "Prepare privately first, then talk with a guide.",
    cta: "Start a guided talk",
    href: "/us/intake",
  },
  {
    key: "flooded",
    label: "Flooded",
    detail: "Pause. Twenty minutes of calm first, then come back.",
    cta: "Calm down first",
    href: "/coach/calm",
  },
];

/** Circles, the temperature dial, today's question and quick tiles, at the top of Us. */
export function UsTop() {
  const { state } = usePreview();
  const [temp, setTemp] = useState<Temperature>("calm");
  const q = questions[daysBetween("2026-01-01", today()) % questions.length] ?? "";
  const current = temps.find((t) => t.key === temp) ?? at(temps, 0);
  return (
    <>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: space.sm }}
      >
        <CircleChip label={PARTNER} selected onPress={() => undefined} />
        {state.circles.map((c) => (
          <CircleChip key={c.id} label={c.name} onPress={() => router.push(`/us/circle/${c.id}`)} />
        ))}
        <CircleChip label="+ New circle" onPress={() => router.push("/us/circles")} />
      </ScrollView>

      <ChatEntry />

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${PARTNER} is stressed. Set your mood`}
        onPress={() => router.push("/us/mood")}
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: space.md,
          backgroundColor: colors.surface,
          borderRadius: 20,
          padding: space.md,
        }}
      >
        <Initial name={PARTNER} color={colors.rose} size={44} />
        <View style={{ flex: 1 }}>
          <Kicker color={colors.textSecondary}>{PARTNER} right now</Kicker>
          <Text style={{ fontFamily: font.bodySemibold, fontSize: 16, color: colors.text }}>
            Stressed, be gentle
          </Text>
        </View>
        <Pill
          label={state.myMood ? `You: ${state.myMood.label}` : "Set yours"}
          color={colors.primary}
        />
      </Pressable>

      <View
        style={{
          backgroundColor: colors.surface,
          borderRadius: 24,
          padding: space.lg,
          gap: space.md,
        }}
      >
        <Kicker>How hot is it between you?</Kicker>
        <View style={{ alignItems: "center" }}>
          <Dial value={temp} label={current.label} />
        </View>
        <Segmented<Temperature>
          options={temps.map((t) => ({ id: t.key, label: t.label }))}
          value={temp}
          onChange={setTemp}
        />
        <Text
          style={{
            fontFamily: font.body,
            fontSize: 15,
            color: colors.textSecondary,
            textAlign: "center",
          }}
        >
          {current.detail}
        </Text>
        <Button label={current.cta} onPress={() => router.push(current.href)} />
      </View>

      <RowCard
        kicker="Tonight's question · hidden until you both answer"
        title={q}
        detail={
          state.questionAnswer
            ? state.partnerAnswered
              ? "Both answered. Tap to see"
              : `Waiting for ${PARTNER}`
            : "Tap the mic and say it"
        }
        icon="mic"
        onPress={() =>
          router.push({
            pathname: "/us/question",
            params: state.questionAnswer ? {} : { voice: "1" },
          })
        }
      />

      <RhythmCard />

      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
        <Tile icon="moon" label="Hard day" color={colors.sky} href="/us/hard-day" />
        <Tile icon="dice" label="Roll a date" color={colors.rose} href="/us/play" />
        <Tile icon="deal" label="Our deals" color={colors.jade} href="/us/templates" />
        <Tile icon="photo" label="Little things" color={colors.gold} href="/us/vault" />
      </View>
    </>
  );
}

function Tile(props: { icon: IconName; label: string; color: string; href: Href }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={props.label}
      onPress={() => router.push(props.href)}
      style={({ pressed }) => ({
        flexBasis: "47%",
        flexGrow: 1,
        flexDirection: "row",
        alignItems: "center",
        gap: space.sm,
        backgroundColor: colors.surface,
        borderRadius: 18,
        padding: space.md,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <Icon name={props.icon} size={22} color={props.color} />
      <Text style={{ fontFamily: font.bodySemibold, fontSize: 15, color: colors.text }}>
        {props.label}
      </Text>
    </Pressable>
  );
}

function CircleChip(props: { label: string; selected?: boolean; onPress(): void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!props.selected }}
      onPress={props.onPress}
      style={{
        borderRadius: radius.pill,
        backgroundColor: props.selected ? colors.primary : colors.surface,
        paddingHorizontal: space.lg,
        paddingVertical: space.sm,
      }}
    >
      <Text
        style={{
          fontFamily: font.bodySemibold,
          color: props.selected ? colors.onPrimary : colors.text,
        }}
      >
        {props.label}
      </Text>
    </Pressable>
  );
}

/** Tools for hard conversations, below the topics list. */
export function UsConflict() {
  return (
    <Card>
      <Heading>Talk it through</Heading>
      <LinkRow
        icon="✎"
        title="Prepare privately first"
        detail="What happened, how I feel, what I need"
        href="/us/intake"
      />
      <LinkRow
        icon="◉"
        title="Talk in person"
        detail="One phone between you listens and guides"
        href="/us/room"
      />
      <LinkRow
        icon="🎙"
        title="Voice session"
        detail="Each on your own phone, one mediator"
        href="/us/voice"
      />
      <LinkRow
        icon="⧉"
        title="What we've learned"
        detail="Shared memory and recurring patterns"
        href="/us/memory"
      />
      <LinkRow
        icon="⇢"
        title="Journeys"
        detail="Guided tracks: money, household, in-laws…"
        href="/us/journeys"
      />
    </Card>
  );
}

/** Closeness and play, near the bottom of Us. */
export function UsMore() {
  const { state } = usePreview();
  return (
    <>
      <Card>
        <Heading>Agreements, made easier</Heading>
        <LinkRow
          icon="▣"
          title="Agreement templates"
          detail="Domain ownership, heads-up pact, family visits"
          href="/us/templates"
        />
      </Card>
      <Card>
        <Heading>Closer</Heading>
        <LinkRow
          icon="🎲"
          title="Play and date ideas"
          detail="Games, a shared-yes idea deck, tonight's dice"
          href="/us/play"
        />
        <LinkRow
          icon="✧"
          title="Little things"
          detail={`${state.vault.length} things to remember about each other`}
          href="/us/vault"
        />
        <LinkRow
          icon="calendar"
          title="Our 2-2-2-2 rhythm"
          detail="Weekly time, dates, getaways and holidays"
          href="/us/rhythm"
        />
        <LinkRow
          icon="book"
          title="Relationship playbook"
          detail="Habits with research behind them, honestly rated"
          href="/grow/rules"
        />
        <LinkRow icon="◷" title="Our dates" detail="Milestones and countdowns" href="/us/dates" />
        <LinkRow
          icon="✺"
          title="Our landscape"
          detail="You, Meera and together, in five areas"
          href="/us/landscape"
        />
        <LinkRow
          icon="◐"
          title="Cycle care cues"
          detail={`${PARTNER} shares her phase with you`}
          href="/us/cycle"
        />
        <LinkRow
          icon="☁"
          title="Hard day"
          detail="Ask for what would help tonight"
          href="/us/hard-day"
        />
      </Card>
    </>
  );
}

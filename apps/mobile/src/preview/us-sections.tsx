import { router } from "expo-router";
import { Pressable, ScrollView, Text, View } from "react-native";
import { Button, Card, Heading, Small } from "@/components/ui";
import { colors, font, radius, space } from "@/lib/theme";
import { PARTNER, daysBetween, questions, today } from "./content";
import { usePreview } from "./store";
import { LinkRow, PreviewNote, Tag } from "./ui";

/** Circles, mood and today's question, at the top of Us. */
export function UsTop() {
  const { state } = usePreview();
  const q = questions[daysBetween("2026-01-01", today()) % questions.length];
  return (
    <>
      <PreviewNote text="Preview · new features use sample data" />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: space.sm }}
      >
        <CircleChip label={`♡ ${PARTNER}`} selected onPress={() => undefined} />
        {state.circles.map((c) => (
          <CircleChip
            key={c.id}
            label={`⌂ ${c.name}`}
            onPress={() => router.push(`/us/circle/${c.id}`)}
          />
        ))}
        <CircleChip label="+ New circle" onPress={() => router.push("/us/circles")} />
      </ScrollView>
      <Card>
        <View
          style={{
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "center",
            gap: space.sm,
          }}
        >
          <View style={{ flex: 1 }}>
            <Small>{PARTNER}'s status</Small>
            <Heading>⚡ Stressed, be gentle</Heading>
          </View>
          <Tag text={state.myMood ? `You: ${state.myMood.emoji}` : "Set yours"} />
        </View>
        <Button label="Moods" variant="quiet" onPress={() => router.push("/us/mood")} />
      </Card>
      <Card>
        <Small>Today's question · locked until you both answer</Small>
        <Heading>{q}</Heading>
        <Button
          label={
            state.questionAnswer
              ? state.partnerAnswered
                ? "See both answers"
                : `Waiting for ${PARTNER}`
              : "Answer privately"
          }
          variant="quiet"
          onPress={() => router.push("/us/question")}
        />
      </Card>
    </>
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
          color: props.selected ? colors.surface : colors.text,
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

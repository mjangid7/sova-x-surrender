import { router } from "expo-router";
import { Pressable, Text, View } from "react-native";
import { Body, Button, Card, Heading, Small } from "@/components/ui";
import { partOfDay } from "@/lib/dates";
import { colors, font, space } from "@/lib/theme";
import {
  PARTNER,
  cyclePhase,
  dayOffset,
  daysBetween,
  defaultRituals,
  questions,
  today,
  visitsLabel,
  visitsLeft,
  wisdom,
} from "./content";
import { usePreview } from "./store";
import { Bar, Heatmap, PreviewNote, Tag, forgivingStreak } from "./ui";

/** The super app additions to Today, shown above the check-in. */
export function TodayTop() {
  const { state } = usePreview();
  const qIndex = daysBetween("2026-01-01", today()) % questions.length;
  return (
    <>
      <PreviewNote text="Preview · new features use sample data" />
      <Card>
        <View
          style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}
        >
          <Heading>{PARTNER} today</Heading>
          <Tag text="⚡ Stressed, be gentle" />
        </View>
        <Small>Set 2 hours ago · shared with you</Small>
        <View style={{ flexDirection: "row", gap: space.sm }}>
          <View style={{ flex: 1 }}>
            <Button
              label={
                state.myMood ? `You: ${state.myMood.emoji} ${state.myMood.label}` : "Set your mood"
              }
              variant="quiet"
              onPress={() => router.push("/us/mood")}
            />
          </View>
        </View>
      </Card>
      <Card>
        <Small>Today's question · answers unlock when you both reply</Small>
        <Heading>{questions[qIndex]}</Heading>
        <Small>
          {state.questionAnswer
            ? state.partnerAnswered
              ? "Both answered. Tap to see"
              : `You answered. Waiting for ${PARTNER}`
            : `${PARTNER} has answered. Her answer stays hidden until you reply`}
        </Small>
        <Button label="Answer" variant="quiet" onPress={() => router.push("/us/question")} />
      </Card>
    </>
  );
}

/** Goal, rituals, heatmap and the rest, shown below the check-in. */
export function TodayMiddle() {
  const { state, update } = usePreview();
  const done = state.ritualsDone[today()] ?? [];
  const streak = forgivingStreak(state.practiceDays);
  const time = partOfDay() === "morning" ? "am" : "pm";
  const shown = defaultRituals.filter((r) => r.time === time);
  const goalDay = state.goal ? daysBetween(state.goal.start, today()) + 1 : 0;
  const goalToday = state.goal?.answers[today()];

  function toggle(id: string) {
    update((s) => {
      const list = s.ritualsDone[today()] ?? [];
      const next = list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
      const days = new Set(s.practiceDays);
      if (next.length) days.add(today());
      return { ...s, ritualsDone: { ...s.ritualsDone, [today()]: next }, practiceDays: [...days] };
    });
  }

  return (
    <>
      {state.goal && goalDay <= 21 && (
        <Card>
          <Small>21-day goal · day {goalDay} of 21</Small>
          <Heading>{state.goal.target}</Heading>
          {goalToday === undefined ? (
            <View style={{ flexDirection: "row", gap: space.sm }}>
              <View style={{ flex: 1 }}>
                <Button
                  label="Yes"
                  onPress={() => router.push({ pathname: "/grow/goal", params: { answer: "yes" } })}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Button
                  label="Not today"
                  variant="quiet"
                  onPress={() => router.push({ pathname: "/grow/goal", params: { answer: "no" } })}
                />
              </View>
            </View>
          ) : (
            <Small>Answered {goalToday ? "yes" : "not today"}. The coach replied.</Small>
          )}
        </Card>
      )}

      <Card>
        <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
          <Heading>{time === "am" ? "Morning ritual" : "Evening ritual"}</Heading>
          <Small>
            {done.filter((id) => shown.some((r) => r.id === id)).length}/{shown.length}
          </Small>
        </View>
        {shown.map((r) => {
          const on = done.includes(r.id);
          return (
            <Pressable
              key={r.id}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on }}
              onPress={() => (r.id === "review" ? router.push("/today/review") : toggle(r.id))}
              style={{
                flexDirection: "row",
                gap: space.md,
                alignItems: "center",
                paddingVertical: 4,
              }}
            >
              <Text style={{ fontSize: 18, color: on ? colors.aligned : colors.textSecondary }}>
                {on ? "●" : "○"}
              </Text>
              <Body muted={on}>{r.label}</Body>
            </Pressable>
          );
        })}
        <View style={{ height: space.sm }} />
        <Heatmap days={state.practiceDays} weeks={18} />
        <Small>
          {streak.days}-day streak
          {streak.restUsed
            ? ` · ${streak.restUsed} rest day${streak.restUsed === 1 ? "" : "s"} used, streak kept`
            : ""}
        </Small>
        <Button
          label="Rituals and progress"
          variant="quiet"
          onPress={() => router.push("/today/rituals")}
        />
      </Card>
    </>
  );
}

/** Wisdom, the nightly review, family and partner cues. */
export function TodayBottom() {
  const { state } = usePreview();
  const w = wisdom[daysBetween("2026-01-01", today()) % wisdom.length] ?? wisdom[0];
  const mom = state.people[0];
  const lastSeen = mom
    ? state.visits.filter((v) => v.personId === mom.id).sort((a, b) => (a.day < b.day ? 1 : -1))[0]
    : undefined;
  const partnerCycleDay = daysBetween(dayOffset(-19), today()) + 1;
  const phase = cyclePhase(partnerCycleDay);
  const reviewedToday = state.reviews.some((r) => r.day === today());
  return (
    <>
      {w && (
        <Card>
          <Small>Daily wisdom · {w.tradition}</Small>
          <Text
            style={{
              fontFamily: font.headingBold,
              fontSize: 18,
              lineHeight: 26,
              color: colors.text,
            }}
          >
            “{w.text}”
          </Text>
          <Small>{w.source}</Small>
          <Button
            label="What it means"
            variant="quiet"
            onPress={() => router.push("/today/wisdom")}
          />
        </Card>
      )}

      <Card>
        <Heading>Nightly review</Heading>
        <Small>Two minutes: how did you do in your roles today?</Small>
        {reviewedToday ? (
          <Small>Done for today. The coach replied.</Small>
        ) : (
          <Button
            label="Start review"
            variant="quiet"
            onPress={() => router.push("/today/review")}
          />
        )}
      </Card>

      <Card>
        <Small>From {PARTNER}'s cycle care · she chose to share this</Small>
        <Heading>{phase.name} phase</Heading>
        <Body muted>{phase.cue}</Body>
        <Button label="Ways to help" variant="quiet" onPress={() => router.push("/us/cycle")} />
      </Card>

      {mom && (
        <Card>
          <Heading>{visitsLabel(mom)}</Heading>
          {lastSeen && <Small>Last saw her {daysBetween(lastSeen.day, today())} days ago</Small>}
          <Bar value={visitsLeft(mom)} max={200} color={colors.accent} label="Visits left" />
          <Button
            label="Visits and family"
            variant="quiet"
            onPress={() => router.push("/grow/visits")}
          />
        </Card>
      )}

      <Card>
        <Heading>Having a hard day?</Heading>
        <Small>Let {PARTNER} know what would help tonight, in one tap.</Small>
        <Button
          label={state.hardDaySent ? "Sent. See what you asked for" : "Signal a hard day"}
          variant="quiet"
          onPress={() => router.push("/us/hard-day")}
        />
      </Card>
    </>
  );
}

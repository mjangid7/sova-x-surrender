import { router } from "expo-router";
import { Pressable, Text, View } from "react-native";
import { Icon } from "@/components/icons";
import { Kicker, Pill, Ring, RowCard, Serif } from "@/components/kit";
import { Card, Heading, PrivateBadge, Small, Title } from "@/components/ui";
import { colors, font, space } from "@/lib/theme";
import { daysBetween, struggles, today, visitsLabel, visitsLeft } from "./content";
import { usePreview } from "./store";
import { LinkRow } from "./ui";

/** The Grow tab's preview sections, above the ten principles. */
export function GrowSections() {
  const { state } = usePreview();
  const path = state.path ? struggles.find((s) => s.id === state.path?.struggle) : null;
  const pathDay = state.path ? Math.min(7, state.path.done.length + 1) : 0;
  const goalDay = state.goal ? daysBetween(state.goal.start, today()) + 1 : 0;
  const yes = state.goal ? Object.values(state.goal.answers).filter(Boolean).length : 0;
  const mom = state.people[0];
  const lastVisit = mom
    ? state.visits.filter((v) => v.personId === mom.id).sort((a, b) => (a.day < b.day ? 1 : -1))[0]
    : undefined;
  const sinceVisit = lastVisit ? daysBetween(lastVisit.day, today()) : null;
  return (
    <>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
        <View style={{ flex: 1 }}>
          <Title>Grow</Title>
        </View>
        <PrivateBadge label="Only you" />
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          state.goal ? `21-day goal, day ${goalDay}. ${state.goal.target}` : "Set a 21-day goal"
        }
        onPress={() => router.push("/grow/goal")}
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: space.lg,
          backgroundColor: colors.surface,
          borderRadius: 24,
          padding: space.lg,
        }}
      >
        <Ring
          value={state.goal ? Math.min(1, goalDay / 21) : 0}
          size={92}
          width={9}
          color={colors.primary}
        >
          <Text style={{ fontFamily: font.heading, fontSize: 24, color: colors.text }}>
            {goalDay}
          </Text>
          <Text style={{ fontFamily: font.body, fontSize: 11, color: colors.textSecondary }}>
            of 21
          </Text>
        </Ring>
        <View style={{ flex: 1, gap: 4 }}>
          <Kicker>21-day goal · {yes} yes</Kicker>
          <Serif size={18}>
            {state.goal?.target ?? "Pick one yes-or-no thing to do for 21 days"}
          </Serif>
        </View>
      </Pressable>

      {mom && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${visitsLabel(mom)}. Open visits`}
          onPress={() => router.push("/grow/visits")}
          style={{
            backgroundColor: colors.toDiscussBackground,
            borderRadius: 24,
            padding: space.lg,
            gap: 6,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "baseline", gap: space.sm }}>
            <Text style={{ fontFamily: font.heading, fontSize: 40, color: colors.primary }}>
              ~{visitsLeft(mom)}
            </Text>
            <Text style={{ fontFamily: font.bodySemibold, fontSize: 16, color: colors.text }}>
              visits left with {mom.name}
            </Text>
          </View>
          <Text style={{ fontFamily: font.body, fontSize: 14, color: colors.textSecondary }}>
            {sinceVisit !== null ? `Last seen ${sinceVisit} days ago · ` : ""}
            {mom.perYear} visits a year at {mom.age}
          </Text>
          <View style={{ flexDirection: "row", gap: space.sm, marginTop: 4 }}>
            <Pill label="I just saw her" color={colors.primary} filled />
            <Pill label="Plan a visit" color={colors.primary} />
          </View>
        </Pressable>
      )}

      <RowCard
        kicker="What's working"
        kickerColor={colors.aligned}
        icon="sparkle"
        iconColor={colors.aligned}
        title="Evening walks lift your mood by 1.4"
        detail="On days you walked without phones, check-ins were 6.8 instead of 5.4."
        onPress={() => router.push("/grow/insights")}
      />

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={path ? `${path.name}, day ${pathDay} of 7` : "Start a 7-day path"}
        onPress={() => router.push(path ? "/grow/path" : "/grow/paths")}
        style={{
          backgroundColor: colors.surface,
          borderRadius: 24,
          padding: space.lg,
          gap: space.sm,
        }}
      >
        <Kicker color={colors.sky}>{path ? `7-day path · day ${pathDay}` : "7-day paths"}</Kicker>
        <Text style={{ fontFamily: font.bodySemibold, fontSize: 17, color: colors.text }}>
          {path ? path.name : "What's weighing on you? Pick a path."}
        </Text>
        {path && (
          <>
            <View style={{ flexDirection: "row", gap: 6 }}>
              {[0, 1, 2, 3, 4, 5, 6].map((d) => {
                const done = state.path?.done.includes(d);
                const now = d === pathDay - 1;
                return (
                  <View
                    key={d}
                    style={{
                      flex: 1,
                      height: 30,
                      borderRadius: 10,
                      alignItems: "center",
                      justifyContent: "center",
                      backgroundColor: done
                        ? colors.alignedBackground
                        : now
                          ? colors.sky
                          : colors.surfaceRaised,
                    }}
                  >
                    {done ? (
                      <Icon name="check" size={14} color={colors.aligned} />
                    ) : (
                      <Text
                        style={{
                          fontFamily: font.bodySemibold,
                          fontSize: 12,
                          color: now ? colors.ground : colors.textSecondary,
                        }}
                      >
                        {d + 1}
                      </Text>
                    )}
                  </View>
                );
              })}
            </View>
            <Small>Today: {path.days[pathDay - 1]}</Small>
          </>
        )}
      </Pressable>

      <RowCard
        kicker={state.profile ? "Your love profile" : "4 minutes · no wrong answers"}
        icon="heart"
        iconColor={colors.rose}
        kickerColor={colors.rose}
        title={state.profile ? "See your profile and your manual" : "Find your love profile"}
        detail="How you attach, feel loved, fight and spend"
        onPress={() => router.push("/grow/love")}
      />

      <RowCard
        kicker="Relationship playbook · evidence-rated"
        icon="book"
        iconColor={colors.gold}
        kickerColor={colors.gold}
        title="Rules that actually help couples"
        detail="2-2-2-2, turning toward, soft starts, repair and more"
        onPress={() => router.push("/grow/rules")}
      />

      <Card>
        <Heading>Practise</Heading>
        <LinkRow
          icon="✎"
          title="Feelings diary"
          detail={`${state.emotions.length} entries · how I feel, how I want to feel`}
          href="/grow/feelings"
        />
        <LinkRow
          icon="≋"
          title="Calm down in five steps"
          detail="Name it, breathe, reframe"
          href="/coach/calm"
        />
        <LinkRow
          icon="❦"
          title="Daily wisdom"
          detail="A passage and what it means"
          href="/today/wisdom"
        />
      </Card>

      <Card>
        <Heading>Know yourself</Heading>
        <LinkRow
          icon="✦"
          title="Life direction"
          detail="Values, North Star and this week's action"
          href="/grow/direction"
        />
        <LinkRow
          icon="◷"
          title="Cycle care"
          detail={state.cycle.on ? "On · you choose what to share" : "Off · optional"}
          href="/grow/cycle"
        />
      </Card>

      <Card>
        <Heading>Progress</Heading>
        <LinkRow icon="↺" title="Choose another path" href="/grow/paths" />
        <LinkRow
          icon="★"
          title="Milestones"
          detail="7, 21, 63 and 365 days"
          href="/grow/milestones"
        />
      </Card>
    </>
  );
}

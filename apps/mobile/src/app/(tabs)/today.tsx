import type { ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { router, type Href } from "expo-router";
import { Pressable, ScrollView, Text, useWindowDimensions, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { format } from "@surrender/shared";
import { Icon, type IconName } from "@/components/icons";
import {
  DayGrid,
  IconButton,
  Initial,
  Kicker,
  MicButton,
  MoodDots,
  Ring,
  RowCard,
  Scene,
  Serif,
  Sky,
} from "@/components/kit";
import { Body, Button } from "@/components/ui";
import { DailyThree } from "@/components/celebrate";
import { CoachTipCard, SituationCard } from "@/components/growth-card";
import { PickedForYou } from "@/components/insight-card";
import { quickTilesFor, withPartner } from "@/learn/personal";
import { situationInfo } from "@/lib/situation";
import { GuideRow, QuestionCard, StageCheckBanner } from "@/components/stage-feed";
import { useFeed } from "@/learn/feed";
import { fromEngine, storyMinutes, storyOfTheDay, trackOf } from "@/learn/stories";
import { useLifeStage } from "@/lib/stage";
import { useApi } from "@/lib/api";
import { config } from "@/lib/config";
import { partOfDay } from "@/lib/dates";
import { useI18n } from "@/lib/i18n";
import { keys, useCheckins, useExpectations, useProfile, useSafetyNotes } from "@/lib/queries";
import { colors, font, space } from "@/lib/theme";
import { daysBetween, today } from "@/lib/dates";
import { PARTNER, defaultRituals, questions } from "@/preview/content";
import { usePreview } from "@/preview/store";
import { forgivingStreak } from "@/preview/ui";
import { RuleTip } from "@/preview/rules-ui";

/**
 * Today: a calm look at the day. The sky follows the hour; each card is one picture and
 * one action: how you are, your partner's mood, tonight's question, a story, the ritual.
 */
export default function Today() {
  const { m } = useI18n();
  const t = m.me.today;
  const api = useApi();
  const queryClient = useQueryClient();
  const { data: profile } = useProfile();
  const { data: checkins } = useCheckins();
  const { data: expectations } = useExpectations();
  const { data: notes } = useSafetyNotes();
  const { width } = useWindowDimensions();
  const w = Math.min(width, 640);
  const part = partOfDay();
  const firstName = profile?.display_name.split(/\s+/)[0] ?? "";
  const answeredAreas = expectations?.length ?? 0;
  const { look, situation } = useLifeStage();
  const feed = useFeed();
  const { state } = usePreview();
  const coupled = withPartner.includes(situation);
  const story = feed.storyOfDay ? fromEngine(feed.storyOfDay) : storyOfTheDay(today());
  const fromFeed = !!feed.storyOfDay;
  const dateLine = new Date().toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "short",
  });

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.ground }} edges={["left", "right"]}>
      <ScrollView contentContainerStyle={{ paddingBottom: space.xxl }}>
        <View style={{ minHeight: 300 }}>
          <Sky part={part} width={w} height={330} stops={look.sky} />
          <SafeAreaView
            edges={["top"]}
            style={{ paddingHorizontal: space.lg, paddingTop: space.md, gap: 4 }}
          >
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <Text style={{ fontFamily: font.bodyMedium, fontSize: 13, color: "#E1D8EC" }}>
                {dateLine}
              </Text>
              <IconButton
                icon="settings"
                label={m.app.settings}
                onPress={() => router.push("/settings")}
                color="#E1D8EC"
              />
            </View>
            <Text
              accessibilityRole="header"
              style={{
                fontFamily: font.heading,
                fontSize: 28,
                letterSpacing: -0.5,
                color: colors.text,
              }}
            >
              {t[part]}
              {firstName ? `, ${firstName}` : ""}
            </Text>
            {!!checkins?.streak && (
              <Text style={{ fontFamily: font.bodySemibold, fontSize: 13, color: colors.jade }}>
                {format(t.streak, { days: checkins.streak })}
              </Text>
            )}
            <Text style={{ fontFamily: font.body, fontSize: 14, color: "#E1D8EC" }}>
              {situationInfo[situation].line}
            </Text>
            <View style={{ marginTop: 6, gap: 10 }}>
              <DailyThree
                also={checkins?.doneToday ? ["checkin"] : []}
                onPress={(kind) =>
                  kind === "checkin"
                    ? router.push("/checkin")
                    : kind === "story"
                      ? router.push({ pathname: "/story/[id]", params: { id: story.id } })
                      : feed.questionOfDay
                        ? router.push({
                            pathname: "/reflect/[id]",
                            params: { id: feed.questionOfDay.id },
                          })
                        : router.push("/library?kind=questions")
                }
              />
            </View>
            {config.previewEnabled && coupled && <PartnerMood />}
          </SafeAreaView>
        </View>

        <View style={{ paddingHorizontal: space.lg, gap: space.md, marginTop: space.md }}>
          {(notes ?? []).map((note) => (
            <View
              key={note.id}
              style={{
                backgroundColor: colors.surface,
                borderRadius: 24,
                padding: space.lg,
                gap: space.sm,
                borderWidth: 1.5,
                borderColor: colors.rose,
              }}
            >
              <Kicker color={colors.rose}>{t.safetyTitle}</Kicker>
              <Body>{note.category === "self_harm" ? t.safetySelfHarm : t.safetyUnsafe}</Body>
              <Button
                label={t.dismiss}
                variant="quiet"
                onPress={() =>
                  void api
                    ?.dismissSafetyNote(note.id)
                    .then(() => queryClient.invalidateQueries({ queryKey: keys.safetyNotes }))
                }
              />
            </View>
          ))}

          <Card>
            {checkins?.doneToday ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push("/checkin")}
                style={{ gap: space.xs }}
              >
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  <Icon name="check" size={16} color={colors.jade} stroke={3} />
                  <Kicker color={colors.jade}>{t.checkedIn}</Kicker>
                </View>
                <Text
                  numberOfLines={3}
                  style={{
                    fontFamily: font.serif,
                    fontSize: 17,
                    lineHeight: 24,
                    color: colors.text,
                  }}
                >
                  {checkins.checkins[0]?.reply ?? t.checkedIn}
                </Text>
              </Pressable>
            ) : (
              <>
                <Kicker>{t.checkinTitle}</Kicker>
                <Serif size={20}>{m.me.checkin.moodQuestion}</Serif>
                <MoodDots
                  value={null}
                  labels={m.me.checkin.moods}
                  onChange={(v) =>
                    router.push({ pathname: "/checkin", params: { mood: String(v) } })
                  }
                />
              </>
            )}
          </Card>

          <PickedForYou />

          <StageCheckBanner />

          <SituationCard />

          {feed.questionOfDay && (
            <View style={{ gap: 8 }}>
              <Kicker color={look.accent}>Your question today</Kicker>
              <QuestionCard
                question={feed.questionOfDay}
                look={look}
                answered={!!state.reflections[feed.questionOfDay.id]}
                wide
              />
            </View>
          )}

          <CoachTipCard />

          {config.previewEnabled && coupled && <TonightsQuestion />}

          <RowCard
            kicker={`Story · ${storyMinutes(story)} min · ${fromFeed ? "For you" : trackOf(story.track).name}`}
            kickerColor={look.accent}
            title={story.title}
            detail={story.hook}
            left={
              <View style={{ width: 72, height: 72, borderRadius: 16, overflow: "hidden" }}>
                <Scene
                  width={72}
                  height={72}
                  left={fromFeed ? look.scene[0] : colors.rose}
                  right={fromFeed ? look.scene[1] : colors.gold}
                  prop={story.frames[0]?.prop}
                />
              </View>
            }
            onPress={() => router.push({ pathname: "/story/[id]", params: { id: story.id } })}
          />

          {feed.guideOfDay && <GuideRow guide={feed.guideOfDay} look={look} />}

          {config.previewEnabled && <Ritual />}

          {config.previewEnabled && coupled && <RuleTip partnerStressed={part === "evening"} />}

          {answeredAreas < 7 && (
            <RowCard
              kicker={format(m.me.expectations.progress, { done: answeredAreas })}
              title={t.expectationsTitle}
              detail="Real moments: money, career, family, home"
              left={
                <Ring value={answeredAreas / 7} size={48} width={5} color={colors.gold}>
                  <Text style={{ fontFamily: font.heading, fontSize: 14, color: colors.text }}>
                    {answeredAreas}
                  </Text>
                </Ring>
              }
              onPress={() => router.push("/expectations")}
            />
          )}

          {config.previewEnabled && <QuickTiles />}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function Card({ children }: { children: ReactNode }) {
  return (
    <View
      style={{
        backgroundColor: colors.surface,
        borderRadius: 24,
        padding: space.lg,
        gap: space.md,
      }}
    >
      {children}
    </View>
  );
}

function PartnerMood() {
  const { state } = usePreview();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${PARTNER} is drained and wants a quiet night. Set your own mood.`}
      onPress={() => router.push("/us/mood")}
      style={{
        marginTop: space.md,
        flexDirection: "row",
        alignItems: "center",
        gap: space.md,
        backgroundColor: "rgba(15,20,28,0.55)",
        borderRadius: 18,
        padding: 10,
        paddingRight: space.md,
      }}
    >
      <View style={{ borderRadius: 26, padding: 3, backgroundColor: `${colors.rose}40` }}>
        <Initial name={PARTNER} color={colors.rose} size={44} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: font.bodySemibold, fontSize: 15, color: colors.text }}>
          {PARTNER} is drained
        </Text>
        <Text style={{ fontFamily: font.body, fontSize: 13, color: "#C9C2D6" }}>
          Wants a quiet night · {state.myMood ? `you: ${state.myMood.label}` : "set yours"}
        </Text>
      </View>
      <Icon name="chevron" size={18} color="#C9C2D6" />
    </Pressable>
  );
}

function TonightsQuestion() {
  const { state } = usePreview();
  const index = daysBetween("2026-01-01", today()) % questions.length;
  const fresh = state.questionDay === today();
  const answered = fresh && !!state.questionAnswer;
  return (
    <Card>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
        <Kicker>Tonight's question</Kicker>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <Icon
            name={answered && state.partnerAnswered ? "check" : "lock"}
            size={14}
            color={colors.textSecondary}
          />
          <Text style={{ fontFamily: font.body, fontSize: 12, color: colors.textSecondary }}>
            {answered
              ? state.partnerAnswered
                ? "Both answered"
                : `Waiting for ${PARTNER}`
              : `${PARTNER} answered`}
          </Text>
        </View>
      </View>
      <Serif size={20}>{questions[index]}</Serif>
      {answered ? (
        <Button
          label={state.partnerAnswered ? `See ${PARTNER}'s answer` : "See your answer"}
          variant="quiet"
          onPress={() => router.push("/us/question")}
        />
      ) : (
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: space.sm,
            marginLeft: -12,
            marginVertical: -12,
          }}
        >
          <MicButton
            listening={false}
            size={56}
            label="Answer by voice"
            onPress={() => router.push({ pathname: "/us/question", params: { voice: "1" } })}
          />
          <Pressable accessibilityRole="button" onPress={() => router.push("/us/question")}>
            <Text style={{ fontFamily: font.bodySemibold, fontSize: 15, color: colors.text }}>
              Tap to answer out loud
            </Text>
            <Text style={{ fontFamily: font.body, fontSize: 13, color: colors.textSecondary }}>
              or type it
            </Text>
          </Pressable>
        </View>
      )}
    </Card>
  );
}

function Ritual() {
  const { state, update } = usePreview();
  const day = today();
  const done = state.ritualsDone[day] ?? [];
  const time = partOfDay() === "morning" ? "am" : "pm";
  const shown = defaultRituals.filter((r) => r.time === time);
  const streak = forgivingStreak(state.practiceDays);

  function toggle(id: string) {
    if (id === "review") return router.push("/today/review");
    update((s) => {
      const list = s.ritualsDone[day] ?? [];
      const next = list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
      const days = new Set(s.practiceDays);
      if (next.length) days.add(day);
      return { ...s, ritualsDone: { ...s.ritualsDone, [day]: next }, practiceDays: [...days] };
    });
  }

  return (
    <Card>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
        <Text style={{ fontFamily: font.headingBold, fontSize: 16, color: colors.text }}>
          {time === "am" ? "Morning ritual" : "Evening ritual"}
        </Text>
        <Text style={{ fontFamily: font.bodySemibold, fontSize: 13, color: colors.jade }}>
          {streak.days}-day streak{streak.restUsed ? " · rest day used" : ""}
        </Text>
      </View>
      <View style={{ flexDirection: "row", gap: space.sm }}>
        {shown.map((r) => {
          const on =
            done.includes(r.id) || (r.id === "review" && state.reviews.some((x) => x.day === day));
          return (
            <Pressable
              key={r.id}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on }}
              onPress={() => toggle(r.id)}
              style={{
                flex: 1,
                minHeight: 76,
                borderRadius: 16,
                padding: 10,
                gap: 8,
                borderWidth: 1.5,
                borderColor: on ? colors.jade : colors.line,
                backgroundColor: on ? "rgba(124,198,166,0.12)" : "transparent",
              }}
            >
              <View
                style={{
                  width: 22,
                  height: 22,
                  borderRadius: 11,
                  backgroundColor: on ? colors.jade : colors.line,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {on && <Icon name="check" size={13} color={colors.ground} stroke={3} />}
              </View>
              <Text
                style={{
                  fontFamily: font.bodySemibold,
                  fontSize: 13,
                  lineHeight: 16,
                  color: colors.text,
                }}
              >
                {r.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <DayGrid days={state.practiceDays} today={day} />
      <Pressable accessibilityRole="button" onPress={() => router.push("/today/rituals")}>
        <Text style={{ fontFamily: font.bodySemibold, fontSize: 14, color: colors.primary }}>
          Rituals and progress
        </Text>
      </Pressable>
    </Card>
  );
}

/** Four shortcuts, picked for the member's stage and gender (learn/personal). */
function QuickTiles() {
  const { me } = useLifeStage();
  const tiles: { icon: IconName; label: string; href: Href; color: string }[] = quickTilesFor(
    me,
    colors,
  );
  return (
    <View style={{ flexDirection: "row", gap: space.sm }}>
      {tiles.map((t) => (
        <Pressable
          key={t.label}
          accessibilityRole="button"
          onPress={() => router.push(t.href)}
          style={({ pressed }) => ({
            flex: 1,
            backgroundColor: colors.surface,
            borderRadius: 18,
            paddingVertical: space.md,
            paddingHorizontal: 4,
            alignItems: "center",
            gap: 8,
            opacity: pressed ? 0.8 : 1,
          })}
        >
          <View
            style={{
              width: 44,
              height: 44,
              borderRadius: 14,
              backgroundColor: `${t.color}22`,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Icon name={t.icon} color={t.color} />
          </View>
          <Text
            style={{
              fontFamily: font.bodySemibold,
              fontSize: 12,
              color: colors.text,
              textAlign: "center",
            }}
          >
            {t.label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

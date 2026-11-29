import { router } from "expo-router";
import { Pressable, Text, View } from "react-native";
import { useCelebrate } from "@/components/celebrate";
import { Icon } from "@/components/icons";
import { Kicker } from "@/components/kit";
import { QuestionsForYou, StoryForYou } from "@/components/agent-cards";
import { PickedForYou, SupportNow, Why } from "@/components/insight-card";
import { PageHero } from "@/components/page";
import { GuideRow } from "@/components/stage-feed";
import { Button, Screen } from "@/components/ui";
import { useInsight } from "@/learn/use-insight";
import { useLook } from "@/lib/look-context";
import { colors, font, space } from "@/lib/theme";
import { today } from "@/preview/content";
import { usePreview } from "@/preview/store";

/**
 * Your plan: what the coach picked and wrote for you this week from your check-ins and
 * answers, the nudges coming up, and the controls to pause or forget. Same screen for
 * everyone; only the contents change.
 */
export default function ForYou() {
  const look = useLook();
  const { on, plan, reading, signals } = useInsight();
  const { state, update } = usePreview();
  const { toast } = useCelebrate();

  return (
    <Screen>
      <PageHero
        kicker="Your plan"
        title="This week, for you"
        intro="Built from your check-ins and answers. The more you share, the better it fits."
        who="private"
        icon="sparkle"
        color={look.accent}
      />

      {!on && (
        <View
          style={{ backgroundColor: colors.surface, borderRadius: 22, padding: space.lg, gap: 8 }}
        >
          <Text style={{ fontFamily: font.headingBold, fontSize: 17, color: colors.text }}>
            Personal picks are paused
          </Text>
          <Text style={{ fontFamily: font.body, fontSize: 14, color: colors.textSecondary }}>
            You're seeing the same lessons and stories as everyone at your stage.
          </Text>
          <Button
            label="Turn them back on"
            onPress={() => update((s) => ({ ...s, aiPaused: false }))}
          />
        </View>
      )}

      {on && !plan.focus && (
        <View
          style={{ backgroundColor: colors.surface, borderRadius: 22, padding: space.lg, gap: 8 }}
        >
          <Text style={{ fontFamily: font.headingBold, fontSize: 17, color: colors.text }}>
            Nothing stands out yet
          </Text>
          <Text
            style={{
              fontFamily: font.body,
              fontSize: 14,
              lineHeight: 20,
              color: colors.textSecondary,
            }}
          >
            Check in for a few days or take your check-up, and your coach will pick stories, lessons
            and questions for how you're doing.
          </Text>
          <Button label="Check in now" onPress={() => router.push("/checkin")} />
          <Button
            label="Take the check-up"
            variant="quiet"
            onPress={() => router.push("/checkup")}
          />
        </View>
      )}

      {on && plan.crisis && <SupportNow />}
      {on && plan.focus && !plan.crisis && (
        <>
          <PickedForYou inPlan />
          {plan.guide && <GuideRow guide={plan.guide} look={look} />}

          {plan.nudges.length > 0 && (
            <View style={{ gap: 8 }}>
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <Kicker color={look.accent2}>Coming up</Kicker>
                <Pressable
                  accessibilityRole="switch"
                  accessibilityState={{ checked: !state.nudgesOff }}
                  onPress={() => update((s) => ({ ...s, nudgesOff: !s.nudgesOff }))}
                  hitSlop={8}
                >
                  <Text style={{ fontFamily: font.bodySemibold, fontSize: 13, color: look.accent }}>
                    {state.nudgesOff ? "Turn nudges on" : "Turn nudges off"}
                  </Text>
                </Pressable>
              </View>
              {plan.nudges.map((n) => (
                <View
                  key={n.text}
                  style={{
                    flexDirection: "row",
                    gap: space.md,
                    alignItems: "center",
                    backgroundColor: "rgba(255,255,255,0.06)",
                    borderRadius: 18,
                    padding: space.md,
                    opacity: state.nudgesOff ? 0.4 : 1,
                  }}
                >
                  <View
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: 10,
                      backgroundColor: look.accent,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Icon name="heart" size={18} color={look.onAccent} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text
                      style={{
                        fontFamily: font.bodySemibold,
                        fontSize: 12,
                        color: colors.textSecondary,
                      }}
                    >
                      {`Surrender · ${n.time}`}
                    </Text>
                    <Text style={{ fontFamily: font.body, fontSize: 14, color: colors.text }}>
                      {n.text}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          )}

          <View
            style={{
              backgroundColor: "rgba(255,255,255,0.04)",
              borderRadius: 22,
              padding: space.lg,
              gap: 6,
            }}
          >
            <Kicker color={colors.textSecondary}>Why these</Kicker>
            <Why
              needs={reading.needs.slice(0, 3).map((n) => ({ id: n.id, evidence: n.evidence }))}
            />
          </View>
        </>
      )}

      {on && !plan.crisis && (
        <>
          <StoryForYou
            topic={plan.story?.topic ?? plan.boost[0]}
            {...(plan.story ? { fallback: plan.story } : {})}
          />

          <QuestionsForYou fallback={plan.followUps} />
        </>
      )}

      <View
        style={{ backgroundColor: colors.surface, borderRadius: 22, padding: space.lg, gap: 8 }}
      >
        <Kicker color={colors.textSecondary}>How this works</Kicker>
        <Text
          style={{
            fontFamily: font.body,
            fontSize: 14,
            lineHeight: 20,
            color: colors.textSecondary,
          }}
        >
          {`Your coach reads your check-ins, check-up and private answers (${signals.length} so far), notices how you're doing, and picks stories, lessons and questions to help. It never shares this with a partner or anyone else.`}
        </Text>
        <Button
          label={state.aiPaused ? "Resume personal picks" : "Pause personal picks"}
          variant="quiet"
          onPress={() => update((s) => ({ ...s, aiPaused: !s.aiPaused }))}
        />
        <Button
          label="Forget what the coach noticed"
          variant="quiet"
          onPress={() => {
            update((s) => ({ ...s, aiForgotAt: today(), quickChecks: [], followUpAnswers: {} }));
            toast("Done. Your coach starts fresh from today.");
          }}
        />
      </View>
    </Screen>
  );
}

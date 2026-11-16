import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ageOn } from "@surrender/shared";
import { bandOf, clampAge, MAX_AGE, MIN_AGE, stages, type Stage } from "@surrender/shared/engine";
import { Icon } from "@/components/icons";
import { IconButton, Kicker, OptionCard, Serif } from "@/components/kit";
import { Button } from "@/components/ui";
import { looks, stageInfo } from "@/lib/look";
import { useProfile } from "@/lib/queries";
import { useLifeStage } from "@/lib/stage";
import { colors, font, space } from "@/lib/theme";
import { today } from "@/preview/content";
import { usePreview } from "@/preview/store";

/**
 * The stage check-in: where are you right now? The answer picks Coach's stories, the
 * questions and guides on Today, and the app's look. Asked again every 30 days.
 */
export default function StageCheck() {
  const current = useLifeStage();
  const { update } = usePreview();
  const { data: profile } = useProfile();
  const profileAge = profile?.date_of_birth ? ageOn(profile.date_of_birth, new Date()) : null;
  const [stage, setStageState] = useState<Stage>(current.stage);
  const [age, setAgeState] = useState(current.age);
  const [touched, setTouched] = useState(false);
  // The profile can load after the screen opens; follow it until the member changes the age.
  useEffect(() => {
    if (touched) return;
    setAgeState(current.age);
    setStageState(current.stage);
  }, [current.age, current.stage, touched]);
  const setStage = (s: Stage) => {
    setTouched(true);
    setStageState(s);
  };
  const setAge = (a: number) => {
    setTouched(true);
    setAgeState(a);
  };
  const look = looks[bandOf(age)];

  function save() {
    update((s) => ({
      ...s,
      lifeStage: {
        stage,
        age: profileAge !== null && clampAge(profileAge) === age ? null : age,
        askedAt: today(),
      },
    }));
    if (router.canGoBack()) router.back();
    else router.replace("/coach");
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.ground }}>
      <ScrollView
        contentContainerStyle={{ padding: space.lg, gap: space.lg, paddingBottom: space.xxl }}
      >
        <IconButton
          icon="back"
          label="Back"
          onPress={() => (router.canGoBack() ? router.back() : router.replace("/today"))}
        />
        <View style={{ gap: space.xs }}>
          <Kicker color={look.accent}>Quick check-in</Kicker>
          <Serif size={26}>Where are you right now?</Serif>
          <Text
            style={{
              fontFamily: font.body,
              fontSize: 14,
              lineHeight: 20,
              color: colors.textSecondary,
            }}
          >
            Your stories, questions and guides follow this. Life moves, so we'll ask again in a
            month. Only you see it.
          </Text>
        </View>

        <View style={{ gap: 10 }}>
          {stages.map((s) => (
            <OptionCard
              key={s}
              wide
              label={stageInfo[s].label}
              detail={stageInfo[s].detail}
              icon={stageInfo[s].icon}
              color={look.accent}
              selected={stage === s}
              onPress={() => setStage(s)}
            />
          ))}
        </View>

        <View
          style={{
            backgroundColor: colors.surface,
            borderRadius: 22,
            padding: space.lg,
            gap: space.sm,
          }}
        >
          <Kicker color={look.accent2}>Your age</Kicker>
          <View style={{ flexDirection: "row", alignItems: "center", gap: space.lg }}>
            <Step
              label="Younger"
              icon="back"
              disabled={age <= MIN_AGE}
              onPress={() => setAge(age - 1)}
            />
            <Text
              accessibilityLiveRegion="polite"
              style={{
                fontFamily: font.heading,
                fontSize: 40,
                color: colors.text,
                minWidth: 64,
                textAlign: "center",
              }}
            >
              {age}
            </Text>
            <Step
              label="Older"
              icon="chevron"
              disabled={age >= MAX_AGE}
              onPress={() => setAge(age + 1)}
            />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={{ fontFamily: font.headingBold, fontSize: 16, color: look.accent }}>
                {look.name}
              </Text>
              <Text style={{ fontFamily: font.body, fontSize: 12, color: colors.textSecondary }}>
                {look.ages} · {look.line[stage]}
              </Text>
            </View>
          </View>
          <Text style={{ fontFamily: font.body, fontSize: 12, color: colors.textSecondary }}>
            {profileAge !== null
              ? `From your date of birth you're ${profileAge}. Change it here to see the app at another age.`
              : "We use this to pick what fits your age."}
          </Text>
        </View>

        <Button label="Show me my feed" onPress={save} />
      </ScrollView>
    </SafeAreaView>
  );
}

function Step(props: {
  label: string;
  icon: "back" | "chevron";
  disabled: boolean;
  onPress(): void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={props.label}
      disabled={props.disabled}
      onPress={props.onPress}
      style={{
        width: 40,
        height: 40,
        borderRadius: 20,
        borderWidth: 1.5,
        borderColor: colors.line,
        alignItems: "center",
        justifyContent: "center",
        opacity: props.disabled ? 0.4 : 1,
      }}
    >
      <Icon name={props.icon} size={16} color={colors.text} />
    </Pressable>
  );
}
